'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  BarChart3,
  BookOpen,
  Building2,
  CircleUserRound,
  FileText,
  Languages,
  LayoutGrid,
  LifeBuoy,
  LogOut,
  Settings,
  Users,
} from 'lucide-react'
import { createClient } from '@/utils/supabase/client'

const navItems = [
  { href: '/admin', label: 'Overview', icon: BarChart3 },
  { href: '/admin/books', label: 'Books', icon: BookOpen },
  { href: '/admin/books/new', label: 'Add Book', icon: FileText },
  { href: '/admin/collections', label: 'Collections', icon: LayoutGrid },
  { href: '/admin/libraries', label: 'Libraries', icon: Building2 },
  { href: '/admin/users', label: 'Users', icon: Users },
  { href: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/admin/support', label: 'Support', icon: LifeBuoy },
  { href: '/admin/settings', label: 'Settings', icon: Settings },
]

type AdminShellProps = {
  user: {
    first_name?: string | null
    last_name?: string | null
    email?: string | null
    role?: string | null
  }
  children: React.ReactNode
}

export function AdminShell({ user, children }: AdminShellProps) {
  const pathname = usePathname() ?? '/'
  const router = useRouter()

  const fullName = [user.first_name, user.last_name].filter(Boolean).join(' ') || 'Admin'
  const initials = fullName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const handleSignOut = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <div className="min-h-screen bg-[#f7f5f1] text-[#1e1a17]">
      <div className="mx-auto flex max-w-[1600px]">
        <aside className="hidden min-h-screen w-72 border-r border-[#e9e1d6] bg-[#1d1a17] text-[#f5f1ea] lg:flex lg:flex-col">
          <div className="border-b border-white/10 px-6 py-5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#d4af37] text-sm font-semibold text-[#1d1a17]">
                A
              </div>
              <div>
                <div className="text-lg font-semibold tracking-tight">Amagoso</div>
                <div className="text-[10px] uppercase tracking-[0.22em] text-[#d4af37]">Admin</div>
              </div>
            </div>
          </div>

          <div className="px-4 py-5">
            <div className="mb-3 px-3 text-[10px] font-medium uppercase tracking-[0.2em] text-[#b7a48c]">Workspace</div>
            <nav className="space-y-1">
              {navItems.map(({ href, label, icon: Icon }) => {
                const active = pathname === href || pathname.startsWith(`${href}/`)

                return (
                  <Link
                    key={href}
                    href={href}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${
                      active ? 'bg-[#d4af37] text-[#1d1a17]' : 'text-[#e8dfd2] hover:bg-white/5'
                    }`}
                  >
                    <Icon size={16} />
                    <span>{label}</span>
                  </Link>
                )
              })}
            </nav>
          </div>

          <div className="mt-auto border-t border-white/10 p-4">
            <div className="mb-3 flex items-center gap-3 rounded-xl bg-white/5 p-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#d4af37] text-xs font-semibold text-[#1d1a17]">
                {initials}
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-white">{fullName}</div>
                <div className="truncate text-[11px] uppercase tracking-[0.14em] text-[#d4af37]">
                  {user.role === 'super_admin' ? 'Super Admin' : 'Staff'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-sm text-[#f4ece0] transition hover:bg-white/5"
            >
              <LogOut size={16} />
              Sign out
            </button>
          </div>
        </aside>

        <main className="min-h-screen flex-1">
          <header className="sticky top-0 z-20 border-b border-[#e9e1d6] bg-[#f7f5f1]/90 backdrop-blur-sm">
            <div className="flex items-center justify-between gap-3 px-5 py-4 sm:px-6">
              <div className="flex items-center gap-3">
                <div className="rounded-xl border border-[#e9e1d6] bg-white p-2 text-[#1d1a17] lg:hidden">
                  <Languages size={16} />
                </div>
                <div>
                  <div className="text-sm uppercase tracking-[0.2em] text-[#7a6b59]">Amagoso Books</div>
                  <div className="text-lg font-semibold tracking-tight text-[#1d1a17]">Admin Dashboard</div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="hidden rounded-xl border border-[#e9e1d6] bg-white px-3 py-2 text-sm text-[#665b50] sm:block">
                  {user.email || 'admin@amagoso.co.za'}
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1d1a17] text-sm font-semibold text-[#f7f5f1]">
                  {initials}
                </div>
              </div>
            </div>
          </header>

          <div className="p-5 sm:p-6">{children}</div>
        </main>
      </div>
    </div>
  )
}
