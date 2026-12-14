import Link from 'next/link';
import { Plus } from 'lucide-react';
import { AdminMenuButton } from './AdminSidebar';

export function AdminPageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="admin-top">
      <div className="px-5 sm:px-8 py-4 flex flex-wrap items-center gap-4">
        <AdminMenuButton />
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-2xl leading-none">{title}</h1>
          {subtitle ? <p className="text-xs text-warmgray/60 mt-1.5">{subtitle}</p> : null}
        </div>
        <div className="ml-auto flex items-center gap-2.5">
          {action !== undefined ? (
            action
          ) : (
            <Link
              href="/admin/products/new"
              className="btn btn-primary btn-sm px-3.5 sm:px-4"
              aria-label="New product"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">New product</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
