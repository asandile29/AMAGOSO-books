'use client'

import { useEffect } from 'react'
import dynamic from 'next/dynamic'
import { mapApiBookToBook } from '@/lib/mapApiBook'
import { useBooksStore } from '@/store/booksStore'

// The SPA uses React Router's BrowserRouter, which needs `document`, so it renders in the browser only.
const App = dynamic(() => import('@/App'), {
  ssr: false,
  loading: () => <div className="min-h-screen bg-charcoal" aria-busy="true" />,
})

type BooksApiEnvelope = {
  success?: boolean
  data?: {
    items?: unknown[]
  }
}

export default function ClientAppShell() {
  const hydrateCatalogue = useBooksStore((state) => state.hydrateCatalogue)

  useEffect(() => {
    let cancelled = false

    const loadCatalogue = async () => {
      try {
        const response = await fetch('/api/books?page=1&pageSize=100', { cache: 'no-store' })
        if (!response.ok) {
          return
        }

        const payload = (await response.json()) as BooksApiEnvelope
        if (!payload.success || !Array.isArray(payload.data?.items) || cancelled) {
          return
        }

        hydrateCatalogue(payload.data.items.map(mapApiBookToBook))
      } catch {
        // Keep the seeded catalogue when the server catalogue is unavailable.
      }
    }

    void loadCatalogue()

    return () => {
      cancelled = true
    }
  }, [hydrateCatalogue])

  return <App />
}
