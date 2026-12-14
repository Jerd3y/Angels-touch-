import type { Metadata } from 'next';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import { requireAdmin } from '@/lib/session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Admin',
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();

  return (
    <div className="min-h-screen min-h-dvh bg-ivory text-navy antialiased lg:flex">
      <AdminSidebar name={user.fullName} email={user.email} />
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
}
