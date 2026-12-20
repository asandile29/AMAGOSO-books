import axios, { AxiosError, type AxiosRequestConfig } from 'axios'
import { supabase } from './supabase'
import type {
  AdminBook, AdminLibrary, AdminUser, ApiEnvelope, AppNotification, AuditEntry, BookDetail, BookForm, Bookmark, BookSummary,
  CatalogueQuery, CheckoutSession, Collection, HistoryItem, Invitation, LibraryForm, LibraryOverview, LibraryProfile, LibraryReport,
  LibrarySubscriptionOverview, Lookup, Me, Member, MyBook, Paged, PaymentStatus, Plan, PlatformReport, Progress, PublicLibrary,
  Purchase, ReadSession, Setting, SystemHealth, Transaction, Activity, SiteInfo, Receipt, MyInvitation, MemberDetail, PermissionCatalogue,
  LibraryApplication, LibraryApplicationForm, OpsDashboard, OpsSubscription, LibraryDetail, Invoice, PaymentQueueItem, Refund, BillingReport,
  Ticket, TicketDetail, Assignee, TicketCategory, TicketStatus,
} from './types'

const base = ((import.meta.env.VITE_API_BASE_URL as string | undefined) || '').replace(/\/$/, '')

export const http = axios.create({ baseURL: `${base}/api`, timeout: 30000 })

// Attach the current Supabase access token (refreshed automatically by supabase-js).
http.interceptors.request.use(async (config) => {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// A non-reader whose session has not passed the authenticator-app check: send them to verify.
http.interceptors.response.use(undefined, (error) => {
  const r = (error as AxiosError<{ code?: string }>)?.response
  if (r?.status === 403 && r.data?.code === 'MFA_REQUIRED' && typeof window !== 'undefined' && window.location.pathname !== '/verify')
    window.location.assign(`/verify?next=${encodeURIComponent(window.location.pathname + window.location.search)}`)
  return Promise.reject(error)
})

/** Normalised API failure: always has a human-readable message and the HTTP status. */
export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string | null) {
    super(message)
    this.name = 'ApiError'
  }
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  const ax = error as AxiosError<Partial<ApiEnvelope<unknown>>>
  if (ax?.isAxiosError) {
    const status = ax.response?.status ?? 0
    const body = ax.response?.data
    if (status === 0) return new ApiError('Cannot reach the Amagoso service. Check your connection and try again.', 0, 'NETWORK')
    if (status === 401) return new ApiError(body?.message || 'Your session has expired. Please sign in again.', 401, body?.code)
    if (status === 403) return new ApiError(body?.message || 'You do not have permission to do that.', 403, body?.code)
    return new ApiError(body?.message || `Request failed (${status}).`, status, body?.code)
  }
  return new ApiError((error as Error)?.message || 'Something went wrong.', 0)
}

async function call<T>(config: AxiosRequestConfig): Promise<T> {
  try {
    const res = await http.request<ApiEnvelope<T>>(config)
    return res.data.data
  } catch (e) {
    throw toApiError(e)
  }
}

/** Same as call() but also returns the server's message (for confirmation toasts). */
async function callWithMessage<T>(config: AxiosRequestConfig): Promise<{ data: T; message?: string | null }> {
  try {
    const res = await http.request<ApiEnvelope<T>>(config)
    return { data: res.data.data, message: res.data.message }
  } catch (e) {
    throw toApiError(e)
  }
}

const get = <T>(url: string, params?: object) => call<T>({ method: 'GET', url, params })
const post = <T>(url: string, data?: unknown, params?: object) => call<T>({ method: 'POST', url, data, params })
const put = <T>(url: string, data?: unknown) => call<T>({ method: 'PUT', url, data })
const del = <T>(url: string) => call<T>({ method: 'DELETE', url })
const upload = <T>(url: string, file: File) => {
  const form = new FormData()
  form.append('file', file)
  return call<T>({ method: 'POST', url, data: form, timeout: 300000 })
}

const clean = (q: object) => Object.fromEntries(Object.entries(q).filter(([, v]) => v !== undefined && v !== null && v !== ''))

let siteInfoPromise: Promise<SiteInfo> | undefined

export const catalogueApi = {
  books: (q: CatalogueQuery) => get<Paged<BookSummary>>('/catalogue/books', clean(q)),
  book: (id: string) => get<BookDetail>(`/catalogue/books/${id}`),
  languages: () => get<Lookup[]>('/catalogue/languages'),
  genres: () => get<Lookup[]>('/catalogue/genres'),
  collections: () => get<Collection[]>('/catalogue/collections'),
  libraries: () => get<PublicLibrary[]>('/catalogue/libraries'),
  plans: () => get<Plan[]>('/catalogue/plans'),
  // Public, rarely-changing settings: fetched once per page load.
  siteInfo: () => (siteInfoPromise ??= get<SiteInfo>('/catalogue/site-info').catch((e) => { siteInfoPromise = undefined; throw e })),
}

export const publicFormsApi = {
  applyForLibrary: (body: LibraryApplicationForm) => callWithMessage<LibraryApplication>({ method: 'POST', url: '/public/library-applications', data: body }),
  contact: (body: { name: string; email: string; subject: string; message: string; category?: string; website?: string }) =>
    callWithMessage<Ticket>({ method: 'POST', url: '/support/contact', data: body }),
}

export const meApi = {
  get: () => get<Me>('/me'),
  updateProfile: (body: { firstName?: string | null; lastName?: string | null; phone?: string | null }) => put<Me>('/me/profile', body),
  library: () => get<MyBook[]>('/me/library'),
  purchases: () => get<Purchase[]>('/me/purchases'),
  history: () => get<HistoryItem[]>('/me/history'),
  bookmarks: (bookId?: string) => get<Bookmark[]>('/me/bookmarks', clean({ bookId })),
  deleteBookmark: (id: string) => del<null>(`/me/bookmarks/${id}`),
  notifications: () => get<AppNotification[]>('/me/notifications'),
  markRead: (id?: string) => post<null>('/me/notifications/read', undefined, clean({ id })),
  receipts: () => get<Receipt[]>('/me/receipts'),
  receipt: (paymentId: string) => get<Receipt>(`/me/receipts/${paymentId}`),
  recommendations: () => get<BookSummary[]>('/me/recommendations'),
  invitations: () => get<MyInvitation[]>('/me/invitations'),
  acceptInvitation: (id: string) => callWithMessage<null>({ method: 'POST', url: `/me/invitations/${id}/accept` }),
  declineInvitation: (id: string) => callWithMessage<null>({ method: 'POST', url: `/me/invitations/${id}/decline` }),
}

export const readerApi = {
  open: (bookId: string) => post<ReadSession>(`/reader/${bookId}/open`),
  progress: (bookId: string) => get<Progress | null>(`/reader/${bookId}/progress`),
  saveProgress: (bookId: string, body: { currentPage: number; totalPages: number; secondsRead?: number }) => put<Progress>(`/reader/${bookId}/progress`, body),
  addBookmark: (bookId: string, body: { pageNumber: number; note?: string | null }) => post<Bookmark>(`/reader/${bookId}/bookmarks`, body),
}

export const paymentsApi = {
  buyBook: (bookId: string) => post<CheckoutSession>('/payments/book', { bookId }),
  subscribeLibrary: (planId: string) => post<CheckoutSession>('/payments/library-subscription', { planId }),
  payInvoice: (invoiceId: string) => post<CheckoutSession>('/payments/invoice', { invoiceId }),
  status: (reference: string) => get<PaymentStatus>(`/payments/${encodeURIComponent(reference)}`),
  devComplete: (reference: string, outcome: 'successful' | 'failed' | 'cancelled') => post<PaymentStatus>('/payments/dev/complete', { reference, outcome }),
}

export const libraryAdminApi = {
  overview: () => get<LibraryOverview>('/library-admin/overview'),
  profile: () => get<LibraryProfile>('/library-admin/profile'),
  updateProfile: (body: LibraryForm) => put<LibraryProfile>('/library-admin/profile', body),
  members: (q: { search?: string; status?: string; page?: number; pageSize?: number }) => get<Paged<Member>>('/library-admin/members', clean(q)),
  invite: (body: { email: string; firstName?: string; lastName?: string }) => callWithMessage<Invitation>({ method: 'POST', url: '/library-admin/members/invite', data: body }),
  member: (membershipId: string) => get<MemberDetail>(`/library-admin/members/${membershipId}`),
  updateMember: (membershipId: string, body: { memberNumber?: string | null }) => put<MemberDetail>(`/library-admin/members/${membershipId}`, body),
  resendInvitation: (id: string) => callWithMessage<Invitation>({ method: 'POST', url: `/library-admin/invitations/${id}/resend` }),
  setMemberStatus: (membershipId: string, status: 'active' | 'suspended' | 'inactive') => put<null>(`/library-admin/members/${membershipId}/status`, { status }),
  removeMember: (membershipId: string) => del<null>(`/library-admin/members/${membershipId}`),
  invitations: () => get<Invitation[]>('/library-admin/invitations'),
  revokeInvitation: (id: string) => del<null>(`/library-admin/invitations/${id}`),
  subscription: () => get<LibrarySubscriptionOverview>('/library-admin/subscription'),
  activity: (page = 1) => get<Paged<Activity>>('/library-admin/activity', { page, pageSize: 50 }),
  reports: () => get<LibraryReport>('/library-admin/reports'),
}

export const adminApi = {
  books: (q: { search?: string; status?: string; page?: number; pageSize?: number }) => get<Paged<AdminBook>>('/admin/books', clean(q)),
  book: (id: string) => get<AdminBook>(`/admin/books/${id}`),
  createBook: (body: BookForm) => post<AdminBook>('/admin/books', body),
  updateBook: (id: string, body: BookForm) => put<AdminBook>(`/admin/books/${id}`, body),
  setBookStatus: (id: string, status: AdminBook['status']) => put<AdminBook>(`/admin/books/${id}/status`, { status }),
  setFeatured: (id: string, isFeatured: boolean) => put<AdminBook>(`/admin/books/${id}/featured`, { isFeatured }),
  uploadBookFile: (id: string, file: File) => upload<AdminBook>(`/admin/books/${id}/file`, file),
  uploadCover: (id: string, file: File) => upload<AdminBook>(`/admin/books/${id}/cover`, file),
  languages: () => get<Lookup[]>('/admin/languages'),
  saveLanguage: (id: string | null, body: { name: string; code?: string | null; description?: string | null; isActive: boolean }) =>
    id ? put<Lookup>(`/admin/languages/${id}`, body) : post<Lookup>('/admin/languages', body),
  genres: () => get<Lookup[]>('/admin/genres'),
  saveGenre: (id: string | null, body: { name: string; code?: string | null; description?: string | null; isActive: boolean }) =>
    id ? put<Lookup>(`/admin/genres/${id}`, body) : post<Lookup>('/admin/genres', body),
  collections: () => get<Collection[]>('/admin/collections'),
  collectionBooks: (id: string) => get<string[]>(`/admin/collections/${id}/books`),
  saveCollection: (id: string | null, body: { name: string; description?: string | null; isFeatured: boolean; isActive: boolean; bookIds?: string[] }) =>
    id ? put<Collection>(`/admin/collections/${id}`, body) : post<Collection>('/admin/collections', body),

  users: (q: { search?: string; role?: string; status?: string; page?: number; pageSize?: number }) => get<Paged<AdminUser>>('/admin/users', clean(q)),
  user: (id: string) => get<AdminUser>(`/admin/users/${id}`),
  setUserStatus: (id: string, status: 'active' | 'suspended' | 'inactive') => put<null>(`/admin/users/${id}/status`, { status }),


  transactions: (q: { page?: number; pageSize?: number; status?: string; purpose?: string; search?: string; from?: string; to?: string }) =>
    get<Paged<Transaction>>('/admin/transactions', clean(q)),
  reports: () => get<PlatformReport>('/admin/reports'),
  audit: (q: { action?: string; userId?: string; page?: number; pageSize?: number }) => get<Paged<AuditEntry>>('/admin/audit', clean(q)),
}

export const superAdminApi = {
  createStaff: (body: { email: string; firstName: string; lastName?: string; role: 'AMAGOSO_STAFF' | 'LIBRARY_OPERATIONS_ADMIN' | 'SUPER_ADMIN'; permissions?: string[] }) =>
    post<AdminUser>('/super-admin/staff', body),
  setRole: (id: string, role: string) => put<null>(`/super-admin/users/${id}/role`, { role }),
  setPermissions: (id: string, permissions: string[]) => put<null>(`/super-admin/users/${id}/permissions`, { permissions }),
  permissions: () => get<PermissionCatalogue>('/super-admin/permissions'),
  plans: () => get<Plan[]>('/super-admin/plans'),
  savePlan: (id: string | null, body: Omit<Plan, 'id' | 'currency'>) => (id ? put<Plan>(`/super-admin/plans/${id}`, body) : post<Plan>('/super-admin/plans', body)),
  settings: () => get<Setting[]>('/super-admin/settings'),
  saveSetting: (key: string, value: string) => put<Setting>(`/super-admin/settings/${encodeURIComponent(key)}`, { value }),
  health: () => get<SystemHealth>('/health/system'),
}
export const operationsApi = {
  dashboard: () => get<OpsDashboard>('/operations/dashboard'),
  applications: (q: { status?: string; page?: number; pageSize?: number }) => get<Paged<LibraryApplication>>('/operations/applications', clean(q)),
  reviewApplication: (id: string, body: { decision: 'under_review' | 'approved' | 'rejected'; notes?: string | null; inviteContactAsAdmin?: boolean }) =>
    callWithMessage<LibraryApplication>({ method: 'PUT', url: `/operations/applications/${id}/review`, data: body }),
  libraries: (q: { search?: string; status?: string; page?: number; pageSize?: number }) => get<Paged<AdminLibrary>>('/operations/libraries', clean(q)),
  library: (id: string) => get<LibraryDetail>(`/operations/libraries/${id}`),
  createLibrary: (body: LibraryForm & { adminEmail?: string | null; adminFirstName?: string | null; adminLastName?: string | null }) =>
    callWithMessage<AdminLibrary>({ method: 'POST', url: '/operations/libraries', data: body }),
  updateLibrary: (id: string, body: LibraryForm) => put<AdminLibrary>(`/operations/libraries/${id}`, body),
  setLibraryStatus: (id: string, status: string) => put<AdminLibrary>(`/operations/libraries/${id}/status`, { status }),
  inviteAdmin: (id: string, email: string) => callWithMessage<Invitation>({ method: 'POST', url: `/operations/libraries/${id}/admin-invitations`, data: { email } }),
  resendInvitation: (libraryId: string, invitationId: string) =>
    callWithMessage<Invitation>({ method: 'POST', url: `/operations/libraries/${libraryId}/invitations/${invitationId}/resend` }),
  subscriptions: (q: { filter?: string; libraryId?: string; page?: number; pageSize?: number }) => get<Paged<OpsSubscription>>('/operations/subscriptions', clean(q)),
  startTrial: (libraryId: string, body: { planId: string; days?: number | null; notes?: string | null }) => post<OpsSubscription>(`/operations/libraries/${libraryId}/trial`, body),
  setSubscriptionStatus: (id: string, body: { status: 'suspended' | 'active' | 'cancelled'; reason: string }) => put<OpsSubscription>(`/operations/subscriptions/${id}/status`, body),
  complimentary: (libraryId: string, body: { planId: string; startDate: string; endDate: string; reason: string }) =>
    post<OpsSubscription>(`/operations/libraries/${libraryId}/complimentary`, body),
}

export const billingApi = {
  report: () => get<BillingReport>('/billing/report'),
  payments: (q: { page?: number; pageSize?: number; status?: string; purpose?: string; search?: string; from?: string; to?: string }) =>
    get<Paged<Transaction>>('/billing/payments', clean(q)),
  invoices: (q: { status?: string; libraryId?: string; search?: string; page?: number; pageSize?: number }) => get<Paged<Invoice>>('/billing/invoices', clean(q)),
  createInvoice: (body: { libraryId: string; planId: string; periodStart?: string | null; dueInDays?: number; notes?: string | null }) => post<Invoice>('/billing/invoices', body),
  cancelInvoice: (id: string, reason: string) => post<Invoice>(`/billing/invoices/${id}/cancel`, { reason }),
  recordManualPayment: (body: { invoiceId: string; manualReference: string; paidOn: string; notes?: string | null }) =>
    callWithMessage<PaymentQueueItem>({ method: 'POST', url: '/billing/manual-payments', data: body }),
  pendingManualPayments: () => get<PaymentQueueItem[]>('/billing/manual-payments/pending'),
  verifyManualPayment: (id: string, body: { decision: 'approve' | 'reject'; notes?: string | null }) =>
    callWithMessage<PaymentQueueItem>({ method: 'POST', url: `/billing/manual-payments/${id}/verify`, data: body }),
  refunds: (q: { status?: string; page?: number; pageSize?: number }) => get<Paged<Refund>>('/billing/refunds', clean(q)),
  requestRefund: (body: { paymentId: string; amount: number; reason: string }) => callWithMessage<Refund>({ method: 'POST', url: '/billing/refunds', data: body }),
  decideRefund: (id: string, body: { decision: 'approve' | 'reject'; notes?: string | null }) => post<Refund>(`/billing/refunds/${id}/decide`, body),
  processRefund: (id: string, providerReference: string) => post<Refund>(`/billing/refunds/${id}/process`, { providerReference }),
}

export const supportApi = {
  create: (body: { subject: string; description: string; category: TicketCategory; priority?: string }) => post<Ticket>('/support/tickets', body),
  mine: (page = 1) => get<Paged<Ticket>>('/support/tickets/mine', { page, pageSize: 25 }),
  ticket: (id: string) => get<TicketDetail>(`/support/tickets/${id}`),
  reply: (id: string, body: { body: string; isInternal?: boolean }) => post<TicketDetail>(`/support/tickets/${id}/messages`, body),
  queue: (q: { status?: string; team?: string; priority?: string; mine?: boolean; unassigned?: boolean; search?: string; page?: number; pageSize?: number }) =>
    get<Paged<Ticket>>('/support/queue', clean(q)),
  update: (id: string, body: { status?: TicketStatus; priority?: string; team?: string; assignedTo?: string | null; unassign?: boolean; escalated?: boolean; resolutionNotes?: string | null }) =>
    put<TicketDetail>(`/support/tickets/${id}`, body),
  assignees: (team: string) => get<Assignee[]>('/support/assignees', { team }),
}
