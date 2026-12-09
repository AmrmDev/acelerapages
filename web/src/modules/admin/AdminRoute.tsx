import { Outlet } from 'react-router';
import { PagesLoader } from '@/shared/ui';
import { useMe } from '@/modules/profile';
import { AdminOnly } from './pages/AdminPage';

/** /admin only for role "admin" (GET /me). The API decides who is admin. */
export function AdminRoute() {
  const { data: me, isLoading } = useMe();
  if (isLoading) return <PagesLoader label="Conferindo acesso…" className="py-24" />;
  if (me?.user.role !== 'admin') return <AdminOnly />;
  return <Outlet />;
}
