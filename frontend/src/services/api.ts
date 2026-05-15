import axios from 'axios'

const baseURL = import.meta.env.VITE_API_URL || '/api'

const api = axios.create({
  baseURL,
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const stored = localStorage.getItem('amagoso-auth')
  if (stored) {
    try {
      const { user } = JSON.parse(stored)
      if (user?.token) config.headers.Authorization = `Bearer ${user.token}`
    } catch {}
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('amagoso-auth')
    }
    return Promise.reject(error)
  }
)

export const booksApi = {
  getAll: () => api.get('/books'),
  getById: (id: string) => api.get(`/books/${id}`),
  search: (query: string) => api.get(`/books/search?q=${query}`),
  getFeatured: () => api.get('/books/featured'),
}

export const authApi = {
  login: (email: string, password: string) => api.post('/auth/login', { email, password }),
  register: (data: object) => api.post('/auth/register', data),
  logout: () => api.post('/auth/logout'),
}

export const librariesApi = {
  getAll: () => api.get('/libraries'),
  getById: (id: string) => api.get(`/libraries/${id}`),
}

export const usersApi = {
  getProfile: () => api.get('/users/me'),
  updateProfile: (data: object) => api.put('/users/me', data),
}

export const authorsApi = {
  getAll: () => api.get('/authors'),
  submit: (manuscript: object) => api.post('/authors/submit', manuscript),
}

export default api
