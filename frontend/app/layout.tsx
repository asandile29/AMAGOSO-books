import type { Metadata } from 'next'
import '../src/index.css'

export const metadata: Metadata = {
  title: 'Amagoso Digital Library',
  description: 'Proudly South African digital library platform built with Next.js.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
