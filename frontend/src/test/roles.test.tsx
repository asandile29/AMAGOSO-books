import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { dashboardPath, can, isEmployee, isLibraryAdmin, isOperations, isStaff, needsMfa } from '@/lib/roles'
import { navigationFor, RequireRole } from '@/components/layout'
import { safeNext } from '@/pages/auth/AuthPages'
import { useAuth } from '@/store/auth'
import type { Me } from '@/lib/types'

const me = (overrides: Partial<Me>): Me => ({
  id: 'u1', email: 'a@example.test', name: 'A', role: 'INDIVIDUAL_USER', status: 'active', permissions: [], ...overrides,
})

describe('dashboardPath', () => {
  it('routes each of the five roles to its own dashboard', () => {
    expect(dashboardPath(null)).toBe('/login')
    expect(dashboardPath(me({}))).toBe('/dashboard/reader')
    expect(dashboardPath(me({ role: 'LIBRARY_USER' }))).toBe('/dashboard/reader')
    expect(dashboardPath(me({ role: 'LIBRARY_ADMIN', administeredLibraryId: 'lib1' }))).toBe('/dashboard/library-admin')
    expect(dashboardPath(me({ role: 'LIBRARY_OPERATIONS_ADMIN' }))).toBe('/dashboard/operations')
    expect(dashboardPath(me({ role: 'AMAGOSO_STAFF' }))).toBe('/dashboard/admin')
    expect(dashboardPath(me({ role: 'SUPER_ADMIN' }))).toBe('/dashboard/super-admin')
  })

  it('does not treat a library-admin role without a library as an administrator', () => {
    const orphan = me({ role: 'LIBRARY_ADMIN', administeredLibraryId: null })
    expect(isLibraryAdmin(orphan)).toBe(false)
    expect(dashboardPath(orphan)).toBe('/dashboard/reader')
  })

  it('keeps content staff and operations separate', () => {
    expect(isStaff(me({ role: 'LIBRARY_OPERATIONS_ADMIN' }))).toBe(false)
    expect(isOperations(me({ role: 'AMAGOSO_STAFF' }))).toBe(false)
    expect(isEmployee(me({ role: 'LIBRARY_ADMIN', administeredLibraryId: 'x' }))).toBe(false)
  })
})

describe('navigationFor', () => {
  const labels = (m: Me) => navigationFor(m).flatMap((g) => g.items.map((i) => i.label))

  it('shows readers only reading and account items', () => {
    const l = labels(me({}))
    expect(l).toEqual(expect.arrayContaining(['My books', 'Library invitations', 'Help & support']))
    expect(l).not.toContain('Books')
    expect(l).not.toContain('Members')
    expect(l).not.toContain('Libraries')
  })

  it('shows staff only the sections their permissions allow', () => {
    const l = labels(me({ role: 'AMAGOSO_STAFF', permissions: ['books.manage'] }))
    expect(l).toContain('Books')
    expect(l).not.toContain('Users')
    expect(l).not.toContain('Libraries')
    expect(l).not.toContain('Invoices')
  })

  it('shows operations admins customers and billing, never the catalogue', () => {
    const l = labels(me({ role: 'LIBRARY_OPERATIONS_ADMIN', permissions: ['libraries.manage', 'billing.manage', 'support.manage'] }))
    expect(l).toEqual(expect.arrayContaining(['Applications', 'Libraries', 'Invoices', 'Manual payments', 'Support desk']))
    expect(l).not.toContain('Books')
    expect(l).not.toContain('Staff, roles & permissions')
  })

  it('shows super admins the platform section', () => {
    const l = labels(me({ role: 'SUPER_ADMIN', permissions: ['books.manage', 'users.manage', 'transactions.view', 'reports.view', 'libraries.manage', 'catalogue.manage', 'books.publish'] }))
    expect(l).toEqual(expect.arrayContaining(['Books', 'Users', 'Transactions', 'Staff, roles & permissions', 'Plans & pricing', 'System health', 'Libraries']))
  })

  it('shows library admins their library section', () => {
    expect(labels(me({ role: 'LIBRARY_ADMIN', administeredLibraryId: 'x' }))).toEqual(expect.arrayContaining(['Members', 'Invitations', 'Subscription & invoices']))
  })

  it('can() reads server-provided permissions only', () => {
    expect(can(me({ role: 'AMAGOSO_STAFF', permissions: [] }), 'books.manage')).toBe(false)
  })
})

describe('safeNext', () => {
  it('only allows same-origin paths', () => {
    expect(safeNext('/dashboard')).toBe('/dashboard')
    for (const bad of ['https://evil.test', '//evil.test', '/\\evil.test', '/\tevil', 'evil']) expect(safeNext(bad)).toBeNull()
  })
})

describe('RequireRole', () => {
  it('blocks users whose role does not match', () => {
    useAuth.setState({ me: me({}), status: 'signedIn' })
    render(<MemoryRouter><RequireRole allow={(m) => m.role === 'SUPER_ADMIN'}><p>secret</p></RequireRole></MemoryRouter>)
    expect(screen.queryByText('secret')).not.toBeInTheDocument()
    expect(screen.getByText(/isn't part of your role/i)).toBeInTheDocument()
  })

  it('renders content for permitted users', () => {
    useAuth.setState({ me: me({ role: 'SUPER_ADMIN' }), status: 'signedIn' })
    render(<MemoryRouter><RequireRole allow={(m) => m.role === 'SUPER_ADMIN'}><p>secret</p></RequireRole></MemoryRouter>)
    expect(screen.getByText('secret')).toBeInTheDocument()
  })
})

describe('needsMfa', () => {
  it('requires an authenticator app for every role except readers', () => {
    expect(needsMfa(me({ role: 'SUPER_ADMIN' }))).toBe(true)
    expect(needsMfa(me({ role: 'AMAGOSO_STAFF' }))).toBe(true)
    expect(needsMfa(me({ role: 'LIBRARY_OPERATIONS_ADMIN' }))).toBe(true)
    expect(needsMfa(me({ role: 'LIBRARY_ADMIN' }))).toBe(true)
    expect(needsMfa(me({ role: 'INDIVIDUAL_USER' }))).toBe(false)
    expect(needsMfa(me({ role: 'LIBRARY_USER' }))).toBe(false)
    expect(needsMfa(null)).toBe(false)
  })
})
