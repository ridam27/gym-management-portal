import { requireAdmin } from '@/lib/auth/session';
import { listMembershipPlans } from '@/services/catalog.service';
import PlansManager from '@/components/PlansManager';

export const dynamic = 'force-dynamic';

export default async function PlansPage() {
  const [admin, plans] = await Promise.all([
    requireAdmin(['super_admin', 'admin']),
    listMembershipPlans(),
  ]);
  const canManage = admin.role === 'super_admin';
  const serialized = plans.map((p) => ({ ...p, price: p.price.toString() }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Membership Plans</h1>
        <p className="mt-1 text-sm text-zinc-400">
          {canManage
            ? 'Manage plans displayed on the public website and used for authoritative in-person pricing.'
            : 'View available membership plans used for authoritative in-person pricing. Only a Super Admin can modify plans.'}
        </p>
      </div>
      <PlansManager initialPlans={serialized} canManage={canManage} />
    </div>
  );
}
