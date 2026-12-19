import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { dashboardPath, can, isLibraryAdmin } from '@/lib/roles'
import { navigationFor, RequireRole } from '@/components/layout'
import { useAuth } from '@/store/auth'
import type { Me } from '@/lib/types'

const me = (overrides: Partial<Me>): Me => ({
  id: 'u1', email: 'a@example.test', name: 'A', role: 'INDIVIDUAL_USER', status: 'active', permissions: [], ...overrides,
})

describe('dashboardPath', () => {
  it('routes each role to exactly one dashboard', () => {
    expect(dashboardPath(null)).toBe('/login')
    expect(dashboardPath(me({}))).toBe('/dashboard/reader')
    expect(dashboardPath(me({ role: 'LIBRARY_USER' }))).toBe('/dashboard/reader')
    expect(dashboardPath(me({ role: 'LIBRARY_ADMIN', administeredLibraryId: 'lib1' }))).toBe('/dashboard/library-admin')
    expect(dashboardPath(me({ role: 'AMAGOSO_STAFF' }))).toBe('/dashboard/admin')
    expect(dashboardPath(me({ role: 'SUPER_ADMIN' }))).toBe('/dashboard/admin')
  })

  it('does not treat a library-admin role without a library as an administrator', () => {
    const orphan = me({ role: 'LIBRARY_ADMIN', administeredLibraryId: null })
    expect(isLibraryAdmin(orphan)).toBe(false)
    expect(dashboardPath(orphan)).toBe('/dashboard/reader')
  })
})

describe('navigationFor', () => {
  const labels = (m: Me) => navigationFor(m).flatMap((g) => g.items.map((i) => i.label))

  it('shows readers only reading and account items', () => {
    const l = labels(me({}))
    expect(l).toContain('My Library')
    expect(l).not.toContain('Books')
    expect(l).not.toContain('Members')
    expect(l).not.toContain('Staff & roles')
  })

  it('shows staff only the sections their permissions allow', () => {
    const l = labels(me({ role: 'AMAGOSO_STAFF', permissions: ['books.manage'] }))
    expect(l).toContain('Books')
    expect(l).not.toContain('Users')
    expect(l).not.toContain('Transactions')
    expect(l).not.toContain('Staff & roles')
  })

  it('shows super admins the platform section', () => {
    const l = labels(me({ role: 'SUPER_ADMIN', permissions: ['books.manage', 'users.manage', 'transactions.view', 'reports.view', 'libraries.manage', 'catalogue.manage', 'books.publish'] }))
    expect(l).toEqual(expect.arrayContaining(['Books', 'Users', 'Transactions', 'Staff & roles', 'Plans & pricing', 'System health']))
  })

  it('shows library admins their library section', () => {
    expect(labels(me({ role: 'LIBRARY_ADMIN', administeredLibraryId: 'x' }))).toEqual(expect.arrayContaining(['Members', 'Invitations', 'Subscription']))
  })

  it('can() reads server-provided permissions only', () => {
    expect(can(me({ role: 'AMAGOSO_STAFF', permissions: [] }), 'books.manage')).toBe(false)
  })
})

describe('RequireRole', () => {
  it('blocks users whose role does not match', () => {
    useAuth.setState({ me: me({}), status: 'signedIn' })
    render(<MemoryRouter><RequireRole allow={(m) => m.role === 'SUPER_ADMIN'}><p>secret</p></RequireRole></MemoryRouter>)
    expect(screen.queryByText('secret')).not.toBeInTheDocument()
    expect(screen.getByText(/don't have access/i)).toBeInTheDocument()
  })

  it('renders content for permitted users', () => {
    useAuth.setState({ me: me({ role: 'SUPER_ADMIN' }), status: 'signedIn' })
    render(<MemoryRouter><RequireRole allow={(m) => m.role === 'SUPER_ADMIN'}><p>secret</p></RequireRole></MemoryRouter>)
    expect(screen.getByText('secret')).toBeInTheDocument()
  })
})
