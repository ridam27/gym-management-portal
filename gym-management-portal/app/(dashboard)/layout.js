import { requireAdmin } from '@/lib/auth/session';
import AdminShell from '@/components/AdminShell';

export const dynamic = 'force-dynamic';

export default async function DashboardLayout({ children }) {
  const admin = await requireAdmin(['super_admin', 'admin']);
  return <AdminShell admin={admin}>{children}</AdminShell>;
}
