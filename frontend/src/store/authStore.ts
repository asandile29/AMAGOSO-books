import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AuthState, RegisterData, User } from '../types'
import { USERS } from '../data/seed'
import { authApi } from '../services/api'

type AuthApiResponse = {
  userId: string
  name: string
  email: string
  role: string
  token: string
  organisationId?: string | null
  organisationName?: string | null
}

const mapRole = (role: string): User['role'] => {
  if (role === 'SUPER_ADMIN') return 'amagoso_super_admin'
  if (role === 'AMAGOSO_STAFF') return 'amagoso_staff'
  if (role === 'LIBRARY_ADMIN') return 'library_admin'
  if (role === 'LIBRARY_USER') return 'library_user'
  return 'individual_reader'
}

// Every role resolves to exactly one dashboard root (architecture.routing_rules).
export const dashboardPathForRole = (role: User['role']): string => {
  switch (role) {
    case 'library_user':
      return '/dashboard/library'
    case 'library_admin':
      return '/dashboard/library-admin'
    case 'amagoso_staff':
    case 'amagoso_super_admin':
      return '/dashboard/admin'
    default:
      return '/dashboard/reader'
  }
}

const mapAuthUser = (payload: AuthApiResponse): User => ({
  id: payload.userId,
  name: payload.name,
  email: payload.email,
  role: mapRole(payload.role),
  institution: payload.organisationName || undefined,
  joinedAt: new Date().toISOString().split('T')[0],
  savedBooks: [],
  readingHistory: [],
  token: payload.token,
  organisationId: payload.organisationId || undefined,
  organisationName: payload.organisationName || undefined,
})

// Seeded demo accounts keep their sample saved books / reading history on the dashboards.
const withDemoActivity = (user: User): User => {
  const demo = USERS.find((u) => u.email.toLowerCase() === user.email.toLowerCase())
  return demo ? { ...user, avatar: demo.avatar, savedBooks: demo.savedBooks, readingHistory: demo.readingHistory } : user
}

const apiErrorMessage = (error: unknown, fallback: string) => {
  const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message
  return message || fallback
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      isLoading: false,

      authMessage: null,

      login: async (email: string, password: string): Promise<boolean> => {
        set({ isLoading: true, authMessage: null })
        try {
          const res = await authApi.login(email, password)
          const payload = res.data?.data as AuthApiResponse | undefined
          if (!payload?.token) {
            set({ isLoading: false, authMessage: 'Invalid email or password.' })
            return false
          }

          set({ user: withDemoActivity(mapAuthUser(payload)), isAuthenticated: true, isLoading: false })
          return true
        } catch (error) {
          set({ isLoading: false, authMessage: apiErrorMessage(error, 'Invalid email or password.') })
          return false
        }
      },

      register: async (data: RegisterData): Promise<boolean> => {
        set({ isLoading: true, authMessage: null })
        try {
          const res = await authApi.register({
            name: data.name,
            email: data.email,
            password: data.password,
            institution: data.institution || null,
          })

          const payload = res.data?.data as AuthApiResponse | undefined
          if (!payload?.token) {
            // 202: the Supabase project requires email confirmation before first sign-in.
            set({ isLoading: false, authMessage: res.data?.message || 'Check your email to confirm your account.' })
            return false
          }

          set({ user: mapAuthUser(payload), isAuthenticated: true, isLoading: false })
          return true
        } catch (error) {
          set({ isLoading: false, authMessage: apiErrorMessage(error, 'Could not create your account.') })
          return false
        }
      },

      logout: () => {
        authApi.logout().catch(() => {
          // No-op for local development.
        })
        set({ user: null, isAuthenticated: false })
      },
    }),
    {
      name: 'amagoso-auth',
      partialize: (state) => ({ user: state.user, isAuthenticated: state.isAuthenticated }),
    }
  )
)
