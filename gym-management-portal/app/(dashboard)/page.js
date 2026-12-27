import Link from 'next/link';
import {
  Users,
  UserCheck,
  UserX,
  ClockAlert,
  CreditCard,
} from 'lucide-react';
import { requireAdmin } from '@/lib/auth/session';
import { getDashboardOverview } from '@/services/dashboard.service';

export const dynamic = 'force-dynamic';

export default async function OverviewPage() {
  const admin = await requireAdmin(['super_admin', 'admin']);
  const isSuperAdmin = admin.role === 'super_admin';
  const { stats, recentActivity } = await getDashboardOverview({ role: admin.role });

  const cards = [
    { label: 'Total Members', value: stats.totalMembers, icon: Users, href: '/members/active' },
    { label: 'Active Members', value: stats.activeMembers, icon: UserCheck, href: '/members/active' },
    { label: 'Expired Memberships', value: stats.expiredMemberships, icon: ClockAlert, href: '/members/expired' },
    { label: 'Inactive Members', value: stats.inactiveMembers, icon: UserX, href: '/members/inactive' },
    { label: 'Available Plans', value: stats.availablePlans, icon: CreditCard, href: '/plans' },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Operations Overview</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Live database metrics across active, expired, and inactive memberships and plans.
        </p>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              href={card.href}
              className="border border-borderdark bg-charcoal p-5 transition hover:border-zinc-500"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  {card.label}
                </span>
                <Icon className="h-4 w-4 text-zinc-500" />
              </div>
              <p className="mt-3 text-3xl font-bold tracking-tight text-white">{card.value}</p>
            </Link>
          );
        })}
      </section>

      <section className="border border-borderdark bg-charcoal">
        <div className="border-b border-borderdark px-5 py-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-white">
            Recent Administrator Activity
          </h2>
        </div>

        {recentActivity.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-zinc-400">
            No administrative actions logged yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-borderdark bg-obsidian text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                <tr>
                  <th className="px-5 py-3">Action</th>
                  <th className="px-5 py-3">Entity</th>
                  <th className="px-5 py-3">Actor</th>
                  <th className="px-5 py-3">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borderdark">
                {recentActivity.map((log) => (
                  <tr key={log.id} className="hover:bg-graphite/40">
                    <td className="px-5 py-3 font-medium text-white">
                      {log.action.replace(/_/g, ' ')}
                    </td>
                    <td className="px-5 py-3 capitalize text-zinc-300">
                      {log.entityType.replace(/_/g, ' ')}
                    </td>
                    <td className="px-5 py-3 text-zinc-300">
                      {log.admin ? (
                        <span className="inline-flex items-center gap-2">
                          <span>{log.admin.name}</span>
                          {isSuperAdmin ? (
                            <span className="border border-borderdark bg-obsidian px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                              {log.admin.role === 'super_admin' ? 'Super Admin' : 'Admin'}
                            </span>
                          ) : null}
                        </span>
                      ) : (
                        'System Scheduler'
                      )}
                    </td>
                    <td className="px-5 py-3 text-xs text-zinc-400">
                      {new Date(log.createdAt).toLocaleString('en-IN', {
                        timeZone: 'Asia/Kolkata',
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
