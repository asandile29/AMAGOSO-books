import { cookies } from 'next/headers'
import { createClient } from '../../utils/supabase/server'

export default async function SupabaseDemoPage() {
  const cookieStore = await cookies()
  const supabase = createClient(cookieStore)

  const { data: books, error } = await supabase
    .from('books_public')
    .select('id, title, author_name')
    .limit(10)

  return (
    <main className="min-h-screen bg-white px-6 py-16">
      <div className="mx-auto max-w-3xl">
        <h1 className="font-display text-4xl text-charcoal mb-4">Supabase Demo</h1>
        <p className="text-charcoal-500 font-sans mb-8">
          This page uses the Supabase SSR helpers and reads from the existing books view.
        </p>

        {error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error.message}
          </div>
        ) : (
          <ul className="space-y-3">
            {books?.map((book) => (
              <li key={book.id} className="rounded-xl border border-charcoal-100 px-4 py-3">
                <div className="font-sans font-semibold text-charcoal">{book.title}</div>
                <div className="text-sm text-charcoal-500">{book.author_name}</div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  )
}
