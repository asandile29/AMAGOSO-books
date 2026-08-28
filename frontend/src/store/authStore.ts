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
  if (role === 'SUPER_ADMIN' || role === 'AMAGOSO_STAFF') return 'admin'
  if (role === 'LIBRARY_ADMIN') return 'librarian'
  return 'reader'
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

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      isLoading: false,

      login: async (email: string, password: string): Promise<boolean> => {
        try {
          set({ isLoading: true })
          const res = await authApi.login(email, password)
          const payload = res.data?.data as AuthApiResponse | undefined
          if (!payload?.token) {
            set({ isLoading: false })
            return false
          }

          set({ user: mapAuthUser(payload), isAuthenticated: true, isLoading: false })
          return true
        } catch {
          // Fallback for local demos when API is unavailable.
          const found = USERS.find((u) => u.email.toLowerCase() === email.toLowerCase())
          if (found && password.length >= 4) {
            set({ user: { ...found, token: 'demo-token-local' }, isAuthenticated: true, isLoading: false })
            return true
          }

          set({ isLoading: false })
          return false
        }
      },

      register: async (data: RegisterData): Promise<boolean> => {
        try {
          set({ isLoading: true })
          const roleMap: Record<RegisterData['role'], string> = {
            admin: 'SUPER_ADMIN',
            librarian: 'LIBRARY_ADMIN',
            reader: 'INDIVIDUAL_USER',
            author: 'INDIVIDUAL_USER',
          }

          const res = await authApi.register({
            name: data.name,
            email: data.email,
            password: data.password,
            role: roleMap[data.role],
            institution: data.institution || null,
          })

          const payload = res.data?.data as AuthApiResponse | undefined
          if (!payload?.token) {
            set({ isLoading: false })
            return false
          }

          set({ user: mapAuthUser(payload), isAuthenticated: true, isLoading: false })
          return true
        } catch {
          set({ isLoading: false })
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
