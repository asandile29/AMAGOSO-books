import { describe, expect, it } from 'vitest'
import { AxiosError, AxiosHeaders } from 'axios'
import { safeNext, passwordProblem } from '@/pages/auth/AuthPages'
import { authErrorMessage } from '@/store/auth'
import { toApiError } from '@/lib/api'
import { money, duration } from '@/lib/format'

describe('safeNext (open-redirect guard)', () => {
  it('allows same-site paths', () => {
    expect(safeNext('/dashboard/reader')).toBe('/dashboard/reader')
    expect(safeNext('/books/1?x=2')).toBe('/books/1?x=2')
  })
  it('rejects external and protocol-relative targets', () => {
    expect(safeNext('https://evil.example')).toBeNull()
    expect(safeNext('//evil.example')).toBeNull()
    expect(safeNext('/\\evil.example')).toBeNull()
    expect(safeNext(null)).toBeNull()
  })
})

describe('passwordProblem', () => {
  it('requires 8+ characters with letters and numbers', () => {
    expect(passwordProblem('short1')).not.toBeNull()
    expect(passwordProblem('lettersonly')).not.toBeNull()
    expect(passwordProblem('12345678')).not.toBeNull()
    expect(passwordProblem('reading2024')).toBeNull()
  })
})

describe('authErrorMessage', () => {
  it('translates Supabase errors without exposing internals', () => {
    expect(authErrorMessage({ message: 'Invalid login credentials' })).toBe('Incorrect email or password.')
    expect(authErrorMessage({ message: 'Email not confirmed' })).toMatch(/confirm your email/)
    expect(authErrorMessage({ message: 'User already registered' })).toMatch(/already exists/)
  })
})

describe('toApiError', () => {
  const axiosError = (status: number, data?: unknown) => {
    const e = new AxiosError('fail', 'ERR', undefined, undefined, { status, data, statusText: '', headers: {}, config: { headers: new AxiosHeaders() } })
    return e
  }
  it('uses the server message and status', () => {
    const e = toApiError(axiosError(402, { success: false, message: 'Buy this book to read it.', code: 'ACCESS_REQUIRED' }))
    expect(e.status).toBe(402)
    expect(e.message).toBe('Buy this book to read it.')
    expect(e.code).toBe('ACCESS_REQUIRED')
  })
  it('gives friendly defaults for auth and network failures', () => {
    expect(toApiError(axiosError(403)).message).toMatch(/permission/)
    expect(toApiError(axiosError(401)).message).toMatch(/sign in/)
    const network = new AxiosError('Network Error', 'ERR_NETWORK')
    expect(toApiError(network).status).toBe(0)
  })
})

describe('format', () => {
  it('formats rand amounts and durations', () => {
    expect(money(99.5)).toMatch(/99[,.]50/)
    expect(money(null)).toBe('—')
    expect(duration(30)).toBe('30s')
    expect(duration(600)).toBe('10 min')
  })
})
