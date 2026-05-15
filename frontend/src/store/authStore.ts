import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AuthState, RegisterData, User } from '../types'
import { USERS } from '../data/seed'

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      isLoading: false,

      login: async (email: string, password: string): Promise<boolean> => {
        set({ isLoading: true })
        await new Promise((r) => setTimeout(r, 800)) // simulate network
        const found = USERS.find((u) => u.email.toLowerCase() === email.toLowerCase())
        if (found && password.length >= 4) {
          set({ user: found, isAuthenticated: true, isLoading: false })
          return true
        }
        set({ isLoading: false })
        return false
      },

      register: async (data: RegisterData): Promise<boolean> => {
        set({ isLoading: true })
        await new Promise((r) => setTimeout(r, 1000))
        const newUser: User = {
          id: `u${Date.now()}`,
          name: data.name,
          email: data.email,
          role: data.role,
          institution: data.institution,
          avatar: '👤',
          joinedAt: new Date().toISOString().split('T')[0],
          savedBooks: [],
          readingHistory: [],
        }
        set({ user: newUser, isAuthenticated: true, isLoading: false })
        return true
      },

      logout: () => set({ user: null, isAuthenticated: false }),
    }),
    {
      name: 'amagoso-auth',
      partialize: (state) => ({ user: state.user, isAuthenticated: state.isAuthenticated }),
    }
  )
)
