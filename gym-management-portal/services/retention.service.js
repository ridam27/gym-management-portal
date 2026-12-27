import {
  prisma,
  dateStringToDbDate,
  getRetentionCutoffDate,
  getTodayDateString,
} from '@/lib/db';
import { recordAdminActivity } from '@/lib/audit';
import { deleteR2Object } from '@/lib/r2';

/**
 * Permanently purge members who have remained inactive for >= 6 calendar months.
 *
 * Safety invariants:
 * - Never deletes active or expired members.
 * - Deletes R2 photos BEFORE deleting PostgreSQL records so failed R2 deletions retry cleanly.
 * - Records only aggregate privacy-safe counts in admin_activity_logs.
 */
export async function runSixMonthRetentionPurge({ triggeredByAdminId = null } = {}) {
  const todayDateStr = getTodayDateString();
  const cutoffDateStr = getRetentionCutoffDate(todayDateStr);
  const cutoffDbDate = dateStringToDbDate(cutoffDateStr);

  const eligibleMembers = await prisma.member.findMany({
    where: {
      memberStatus: 'inactive',
      inactiveSince: {
        not: null,
        lte: cutoffDbDate,
      },
    },
    select: {
      id: true,
      profileImageKey: true,
    },
  });

  let deletedCount = 0;
  let failedCount = 0;

  for (const member of eligibleMembers) {
    try {
      if (member.profileImageKey) {
        await deleteR2Object({ objectKey: member.profileImageKey });
      }

      const res = await prisma.member.deleteMany({
        where: {
          id: member.id,
          memberStatus: 'inactive',
          inactiveSince: { lte: cutoffDbDate },
        },
      });
      if (res.count > 0) {
        deletedCount += 1;
      }
    } catch (error) {
      failedCount += 1;
      console.error('Retention purge skipped member due to R2/DB error:', error?.message || error);
    }
  }

  await recordAdminActivity({
    adminId: triggeredByAdminId,
    action: 'RETENTION_PURGE_RUN',
    entityType: 'system',
    details: {
      businessDate: todayDateStr,
      retentionCutoffDate: cutoffDateStr,
      eligibleCount: eligibleMembers.length,
      deletedCount,
      failedCount,
    },
  });

  return {
    businessDate: todayDateStr,
    retentionCutoffDate: cutoffDateStr,
    eligibleCount: eligibleMembers.length,
    deletedCount,
    failedCount,
  };
}
