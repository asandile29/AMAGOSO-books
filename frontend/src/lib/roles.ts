import type { ApiRole, Me } from './types'

export const ROLE_LABELS: Record<ApiRole, string> = {
  SUPER_ADMIN: 'Super administrator',
  AMAGOSO_STAFF: 'Amagoso staff',
  LIBRARY_ADMIN: 'Library administrator',
  LIBRARY_USER: 'Library member',
  INDIVIDUAL_USER: 'Reader',
}

export const PERMISSION_LABELS: Record<string, string> = {
  'books.manage': 'Manage books (create, edit, upload)',
  'books.publish': 'Publish and archive books',
  'catalogue.manage': 'Manage languages, genres and collections',
  'libraries.manage': 'Manage libraries and subscriptions',
  'users.manage': 'Manage user accounts',
  'transactions.view': 'View transactions',
  'reports.view': 'View reports and audit logs',
}

export const isStaff = (me?: Me | null) => me?.role === 'SUPER_ADMIN' || me?.role === 'AMAGOSO_STAFF'
export const isSuperAdmin = (me?: Me | null) => me?.role === 'SUPER_ADMIN'
export const isLibraryAdmin = (me?: Me | null) => me?.role === 'LIBRARY_ADMIN' && Boolean(me.administeredLibraryId)
export const can = (me: Me | null | undefined, permission: string) => Boolean(me?.permissions.includes(permission))

/** The single landing dashboard for each role. The server still authorises every request. */
export function dashboardPath(me?: Me | null): string {
  if (!me) return '/login'
  if (isStaff(me)) return '/dashboard/admin'
  if (isLibraryAdmin(me)) return '/dashboard/library-admin'
  return '/dashboard/reader'
}
