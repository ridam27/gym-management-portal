import { prisma } from '@/lib/db';

/**
 * Compute authoritative dashboard metrics directly from PostgreSQL.
 * Non-super_admin viewers only receive activity logs authored by `admin` accounts
 * (excluding `super_admin` and system scheduler logs).
 */
export async function getDashboardOverview({ role = 'admin' } = {}) {
  const activityWhere = role === 'super_admin' ? undefined : { admin: { role: 'admin' } };

  const [memberGroups, availablePlans, recentActivity] = await Promise.all([
    prisma.member.groupBy({
      by: ['memberStatus'],
      _count: { _all: true },
    }),
    prisma.membershipPlan.count({ where: { isActive: true } }),
    prisma.adminActivityLog.findMany({
      where: activityWhere,
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: {
        admin: {
          select: { name: true, role: true },
        },
      },
    }),
  ]);

  let totalMembers = 0;
  let activeMembers = 0;
  let inactiveMembers = 0;
  let expiredMemberships = 0;

  for (const row of memberGroups) {
    const count = row._count._all;
    totalMembers += count;
    if (row.memberStatus === 'active') activeMembers += count;
    else if (row.memberStatus === 'inactive') inactiveMembers += count;
    else if (row.memberStatus === 'expired') expiredMemberships += count;
  }

  return {
    stats: {
      totalMembers,
      activeMembers,
      inactiveMembers,
      expiredMemberships,
      availablePlans,
    },
    recentActivity,
  };
}
