import { requireAdmin } from '@/lib/auth/session';
import { prisma, DEFAULT_BUSINESS_TIMEZONE, GRACE_PERIOD_DAYS, INACTIVE_RETENTION_MONTHS } from '@/lib/db';
import { isR2Configured } from '@/lib/r2';
import SettingsManager from '@/components/SettingsManager';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const currentAdmin = await requireAdmin(['super_admin', 'admin']);
  const isSuperAdmin = currentAdmin.role === 'super_admin';

  const [admins, recentSystemLogs] = await Promise.all([
    isSuperAdmin
      ? prisma.adminProfile.findMany({
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            email: true,
            name: true,
            role: true,
            isActive: true,
            createdAt: true,
          },
        })
      : Promise.resolve([]),
    isSuperAdmin
      ? prisma.adminActivityLog.findMany({
          where: { entityType: 'system' },
          orderBy: { createdAt: 'desc' },
          take: 6,
        })
      : Promise.resolve([]),
  ]);

  const serializedAdmins = admins.map((a) => ({
    ...a,
    createdAt: a.createdAt.toISOString(),
  }));

  const serializedSystemLogs = recentSystemLogs.map((l) => ({
    ...l,
    createdAt: l.createdAt.toISOString(),
  }));

  const systemConfig = {
    businessTimezone: DEFAULT_BUSINESS_TIMEZONE,
    gracePeriodDays: GRACE_PERIOD_DAYS,
    retentionMonths: INACTIVE_RETENTION_MONTHS,
    ...(isSuperAdmin
      ? {
          r2Configured: isR2Configured(),
          cronSecretConfigured: Boolean(process.env.CRON_SECRET),
        }
      : {}),
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Application &amp; Admin Settings</h1>
        <p className="mt-1 text-sm text-zinc-400">
          {isSuperAdmin
            ? 'Administrator access control, membership lifecycle rules, and maintenance job status.'
            : 'Your administrator profile and membership lifecycle policies.'}
        </p>
      </div>

      <SettingsManager
        currentAdmin={currentAdmin}
        initialAdmins={serializedAdmins}
        systemLogs={serializedSystemLogs}
        systemConfig={systemConfig}
      />
    </div>
  );
}
