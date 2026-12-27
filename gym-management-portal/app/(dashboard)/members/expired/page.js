import { requireAdmin } from '@/lib/auth/session';
import { DEFAULT_BUSINESS_TIMEZONE } from '@/lib/db';
import { serializeMember } from '@/lib/serialize';
import { listMembers } from '@/services/members.service';
import { getActiveMembershipPlans } from '@/services/catalog.service';
import MembersManager from '@/components/MembersManager';
import PaginationBar from '@/components/PaginationBar';

export const dynamic = 'force-dynamic';

export default async function ExpiredMembersPage({ searchParams }) {
  const params = await searchParams;
  const search = typeof params.search === 'string' ? params.search : '';
  const page = Number(params.page) || 1;

  const [admin, result, serializedPlans] = await Promise.all([
    requireAdmin(['super_admin', 'admin']),
    listMembers({ status: 'expired', search, page, pageSize: 15 }),
    getActiveMembershipPlans(),
  ]);
  const canDelete = admin.role === 'super_admin';
  const serializedItems = result.items.map(serializeMember);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Expired Members</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Memberships expired within the 30-day grace period before transitioning to Inactive.
        </p>
      </div>

      <MembersManager
        items={serializedItems}
        activePlans={serializedPlans}
        basePath="/members/expired"
        initialSearch={search}
        initialStatus="expired"
        canDelete={canDelete}
        allowBulkDelete={canDelete}
        totalCount={result.total}
        businessTimezone={DEFAULT_BUSINESS_TIMEZONE}
      />

      <PaginationBar
        page={result.page}
        totalPages={result.totalPages}
        total={result.total}
        basePath="/members/expired"
        searchParams={{ search }}
      />
    </div>
  );
}
