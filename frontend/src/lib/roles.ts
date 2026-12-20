import type { ApiRole, Me } from './types'

export const ROLE_LABELS: Record<ApiRole, string> = {
  SUPER_ADMIN: 'Super administrator',
  AMAGOSO_STAFF: 'Amagoso staff',
  LIBRARY_OPERATIONS_ADMIN: 'Library operations',
  LIBRARY_ADMIN: 'Librarian',
  LIBRARY_USER: 'Library member',
  INDIVIDUAL_USER: 'Reader',
}

export const PERMISSION_LABELS: Record<string, string> = {
  'books.manage': 'Manage books (create, edit, upload files)',
  'books.publish': 'Publish, unpublish and archive books',
  'books.pricing': 'Set book prices',
  'catalogue.manage': 'Manage languages, genres, collections and featured books',
  'support.content': 'Answer book-content support tickets',
  'libraries.manage': 'Onboard and manage libraries',
  'subscriptions.manage': 'Manage library subscriptions and trials',
  'billing.manage': 'Issue invoices and record manual payments',
  'payments.verify': 'Verify manual payments (four-eyes)',
  'refunds.request': 'Request refunds',
  'support.manage': 'Work the support desk',
  'users.manage': 'Manage user accounts',
  'transactions.view': 'View transactions',
  'reports.view': 'View reports',
  'audit.view': 'View the audit log',
}

export const isSuperAdmin = (me?: Me | null) => me?.role === 'SUPER_ADMIN'
/** Company staff area (catalogue & content). */
export const isStaff = (me?: Me | null) => me?.role === 'SUPER_ADMIN' || me?.role === 'AMAGOSO_STAFF'
/** Library operations area (customers, subscriptions, billing, support). */
export const isOperations = (me?: Me | null) => me?.role === 'SUPER_ADMIN' || me?.role === 'LIBRARY_OPERATIONS_ADMIN'
/** Any Amagoso employee. */
export const isEmployee = (me?: Me | null) => isStaff(me) || isOperations(me)
export const isLibraryAdmin = (me?: Me | null) => me?.role === 'LIBRARY_ADMIN' && Boolean(me.administeredLibraryId)
export const can = (me: Me | null | undefined, permission: string) => Boolean(me?.permissions.includes(permission))
export const canAny = (me: Me | null | undefined, ...permissions: string[]) => permissions.some((p) => can(me, p))

/** The landing dashboard for each role. The server still authorises every request. */
export function dashboardPath(me?: Me | null): string {
  if (!me) return '/login'
  if (me.role === 'SUPER_ADMIN') return '/dashboard/super-admin'
  if (me.role === 'LIBRARY_OPERATIONS_ADMIN') return '/dashboard/operations'
  if (me.role === 'AMAGOSO_STAFF') return '/dashboard/admin'
  if (isLibraryAdmin(me)) return '/dashboard/library-admin'
  return '/dashboard/reader'
}

/** Every role except readers must sign in with an authenticator app (the API enforces this too). */
export const needsMfa = (me?: Me | null) => Boolean(me) && me!.role !== 'INDIVIDUAL_USER' && me!.role !== 'LIBRARY_USER'
