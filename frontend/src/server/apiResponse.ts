import { NextResponse } from 'next/server'

export function ok<T>(data: T, message: string | null = null, init?: ResponseInit) {
  return NextResponse.json({ success: true, message, data }, init)
}

export function fail(message: string, status = 400, code?: string) {
  return NextResponse.json(
    { success: false, message, data: null, ...(code ? { code } : {}) },
    { status }
  )
}
