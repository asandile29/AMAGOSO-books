import Link from 'next/link'
import { ArrowUpRight, BookOpen, Search } from 'lucide-react'
import { getAdminBooks, requireAdminAccess } from '@/lib/admin'

export default async function AdminBooksPage() {
  await requireAdminAccess()
  const { data: books, error } = await getAdminBooks()

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="text-xs uppercase tracking-[0.2em] text-[#7a6b59]">Content</div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#1d1a17]">Books</h1>
        </div>

        <Link
          href="/admin/books/new"
          className="inline-flex items-center gap-2 rounded-xl bg-[#1d1a17] px-4 py-2.5 text-sm font-medium text-[#f7f5f1] transition hover:bg-[#2d2825]"
        >
          Add Book
          <ArrowUpRight size={16} />
        </Link>
      </div>

      <div className="rounded-[28px] border border-[#e9e1d6] bg-white p-5 shadow-[0_8px_24px_rgba(30,26,23,0.04)]">
        <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-[#e9e1d6] bg-[#f7f5f1] px-4 py-3">
          <div className="flex items-center gap-2 text-[#665b50]">
            <Search size={16} />
            <span className="text-sm">Search books</span>
          </div>
          <span className="text-xs uppercase tracking-[0.18em] text-[#7a6b59]">{books.length} results</span>
        </div>

        {error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">Unable to load books right now.</div>
        ) : books.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#d9cdbf] bg-[#faf7f2] p-8 text-center text-[#665b50]">
            <BookOpen className="mx-auto mb-3 text-[#d4af37]" size={26} />
            <div className="text-lg font-medium text-[#1d1a17]">No books yet</div>
            <div className="mt-1 text-sm">Add your first book to begin building the catalogue.</div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm text-[#1d1a17]">
              <thead>
                <tr className="border-b border-[#efe7dc] text-[#7a6b59]">
                  <th className="px-3 py-3 font-medium">Title</th>
                  <th className="px-3 py-3 font-medium">Author</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  <th className="px-3 py-3 font-medium">Language</th>
                  <th className="px-3 py-3 font-medium">Genre</th>
                </tr>
              </thead>
              <tbody>
                {books.map((book) => (
                  <tr key={String(book.id ?? Math.random())} className="border-b border-[#f1e9df] last:border-0">
                    <td className="px-3 py-3 font-medium">{String((book as any).title ?? 'Untitled')}</td>
                    <td className="px-3 py-3 text-[#4b4138]">{String((book as any).author_name ?? 'Unknown author')}</td>
                    <td className="px-3 py-3">
                      <span className="inline-flex rounded-full bg-[#f3ead5] px-2 py-1 text-[11px] uppercase tracking-[0.14em] text-[#5d4a1d]">
                        {String((book as any).status ?? 'draft')}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-[#4b4138]">{String((book as any).language_id ?? '—')}</td>
                    <td className="px-3 py-3 text-[#4b4138]">{String((book as any).genre_id ?? '—')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
