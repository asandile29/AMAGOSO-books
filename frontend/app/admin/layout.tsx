import { AdminShell } from '@/components/admin/AdminShell'
import { requireAdminAccess } from '@/lib/admin'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireAdminAccess()

  return <AdminShell user={profile}>{children}</AdminShell>
}
