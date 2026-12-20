// Mirrors backend/DTOs/DTOs.cs (ASP.NET serialises camelCase). Keep in sync with the API.

export type ApiRole = 'SUPER_ADMIN' | 'AMAGOSO_STAFF' | 'LIBRARY_OPERATIONS_ADMIN' | 'LIBRARY_ADMIN' | 'LIBRARY_USER' | 'INDIVIDUAL_USER'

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
  pageCount?: number | null
  libraryEligible: boolean
  fileFormat?: string | null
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
  billingInterval: 'monthly' | 'quarterly' | 'yearly'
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
  popular?: boolean
  new?: boolean
  sort?: '' | 'title' | 'year' | 'price' | 'popular'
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
  format: 'pdf' | 'epub' | string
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
  role: string
  status: string
  expiresAt: string
  createdAt: string
  sendCount: number
  lastSentAt: string
}

export interface MyInvitation {
  id: string
  libraryId: string
  libraryName: string
  role: string
  expiresAt: string
  createdAt: string
}

export interface MemberDetail {
  member: Member
  phone?: string | null
  memberNumber?: string | null
  readingSessions: number
  minutesRead: number
  booksStarted: number
  lastReadAt?: string | null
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
  invoices: Invoice[]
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
  status: 'draft' | 'processing' | 'published' | 'unpublished' | 'archived'
  isFeatured: boolean
  isNew: boolean
  isPopular: boolean
  collectionIds: string[]
  createdAt: string
  updatedAt: string
  publishedAt?: string | null
  pageCount?: number | null
  libraryEligible: boolean
  fileFormat?: string | null
  fileSizeBytes?: number | null
  publishBlockers: string[]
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
  pageCount?: number | null
  libraryEligible: boolean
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
  authAdminConfigured: boolean
  storageMode: string
}

export interface SiteInfo {
  supportEmail?: string | null
  supportPhone?: string | null
  maintenanceMessage?: string | null
}

export interface PermissionCatalogue {
  content: string[]
  operations: string[]
  shared: string[]
}

export interface Receipt {
  paymentId: string
  reference: string
  invoiceNumber?: string | null
  description: string
  amount: number
  currency: string
  status: string
  provider?: string | null
  paidAt?: string | null
  createdAt: string
  billedTo: string
  libraryName?: string | null
}

// ---------------------------------------------------------------- library operations
export interface LibraryApplication {
  id: string
  organisationName: string
  organisationType?: string | null
  contactPerson: string
  email: string
  phone?: string | null
  address?: string | null
  city?: string | null
  province?: string | null
  country: string
  estimatedMembers?: number | null
  planId?: string | null
  planName?: string | null
  message?: string | null
  status: 'submitted' | 'under_review' | 'approved' | 'rejected' | string
  reviewedBy?: string | null
  reviewedAt?: string | null
  reviewNotes?: string | null
  libraryId?: string | null
  createdAt: string
}

export interface LibraryApplicationForm {
  organisationName: string
  organisationType?: string | null
  contactPerson: string
  email: string
  phone?: string | null
  address?: string | null
  city?: string | null
  province?: string | null
  estimatedMembers?: number | null
  planId?: string | null
  message?: string | null
  website?: string | null
}

export interface OpsSubscription {
  id: string
  libraryId: string
  libraryName: string
  planId: string
  planName: string
  status: string
  startDate?: string | null
  endDate?: string | null
  daysRemaining?: number | null
  provider?: string | null
  price: number
  currency: string
  billingInterval: string
  maxUsers?: number | null
  activeMembers: number
  notes?: string | null
  createdAt: string
}

export interface OpsDashboard {
  totalLibraries: number
  activeLibraries: number
  inactiveLibraries: number
  pendingLibraries: number
  activeSubscriptions: number
  trialSubscriptions: number
  expiringSubscriptions30d: number
  overdueSubscriptions: number
  outstandingInvoices: number
  outstandingAmount: number
  overdueInvoices: number
  paymentsAwaitingVerification: number
  pendingApplications: number
  openTickets: number
  totalMembers: number
  activeMembers: number
  revenue30d: number
  expiring: OpsSubscription[]
  recentApplications: LibraryApplication[]
}

export interface LibraryDetail {
  library: AdminLibrary
  country?: string | null
  organisationType?: string | null
  contactPerson?: string | null
  administrators: Member[]
  pendingInvitations: Invitation[]
  subscriptions: OpsSubscription[]
  invoices: Invoice[]
  payments: Transaction[]
  tickets: Ticket[]
  usage: LibraryReport
}

export interface Invoice {
  id: string
  invoiceNumber: string
  libraryId?: string | null
  libraryName?: string | null
  userId?: string | null
  userEmail?: string | null
  planId?: string | null
  planName?: string | null
  subscriptionId?: string | null
  paymentId?: string | null
  description?: string | null
  amount: number
  currency: string
  status: string
  periodStart?: string | null
  periodEnd?: string | null
  dueDate?: string | null
  paidAt?: string | null
  notes?: string | null
  createdAt: string
  isOverdue: boolean
}

export interface PaymentQueueItem {
  payment: Transaction
  manualReference?: string | null
  notes?: string | null
  recordedBy?: string | null
  recordedById?: string | null
  invoiceNumber?: string | null
  invoiceId?: string | null
  canVerify: boolean
}

export interface Refund {
  id: string
  paymentId: string
  paymentReference?: string | null
  purpose?: string | null
  paymentAmount: number
  amount: number
  currency: string
  reason: string
  status: 'requested' | 'approved' | 'rejected' | 'processed' | string
  requestedBy?: string | null
  decidedBy?: string | null
  decidedAt?: string | null
  decisionNotes?: string | null
  providerReference?: string | null
  processedAt?: string | null
  createdAt: string
  customerEmail?: string | null
  libraryName?: string | null
}

export interface StatusCount {
  status: string
  count: number
  amount: number
}

export interface BillingReport {
  collected30d: number
  collectedYear: number
  outstanding: number
  overdue: number
  refunded: number
  successfulPayments30d: number
  failedPayments30d: number
  revenueByMonth: { month: string; bookSales: number; subscriptions: number }[]
  invoicesByStatus: StatusCount[]
  paymentsByStatus: StatusCount[]
}

// ---------------------------------------------------------------- support
export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'WAITING_FOR_LIBRARY' | 'RESOLVED' | 'CLOSED'
export type TicketCategory = 'general' | 'library_account' | 'subscription' | 'billing' | 'billing_dispute' | 'book_content' | 'reading' | 'technical'

export interface Ticket {
  id: string
  ticketNumber: string
  subject: string
  category: string
  priority: string
  status: TicketStatus
  team: string
  escalated: boolean
  source: string
  requesterName: string
  requesterEmail?: string | null
  libraryId?: string | null
  libraryName?: string | null
  assignedToId?: string | null
  assignedToName?: string | null
  messageCount: number
  createdAt: string
  updatedAt: string
  resolvedAt?: string | null
  closedAt?: string | null
}

export interface TicketMessage {
  id: string
  authorName: string
  fromAmagoso: boolean
  body: string
  isInternal: boolean
  createdAt: string
}

export interface TicketDetail {
  ticket: Ticket
  description: string
  resolutionNotes?: string | null
  messages: TicketMessage[]
  canManage: boolean
}

export interface Assignee {
  id: string
  name: string
  role: string
}
