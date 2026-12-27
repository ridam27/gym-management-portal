import {
  prisma,
  dateStringToDbDate,
  getGracePeriodExpiryCutoff,
  getTodayDateString,
} from '@/lib/db';
import { recordAdminActivity } from '@/lib/audit';

/**
 * Daily automated membership lifecycle transition:
 * 1. Active memberships whose expiry date has passed -> 'expired'
 * 2. Expired memberships past the 30-calendar-day grace period -> 'inactive' (with inactive_since = today)
 *
 * Idempotent and safe for repeated daily runs.
 */
export async function runDailyMembershipLifecycle({ triggeredByAdminId = null } = {}) {
  const todayDateStr = getTodayDateString();
  const todayDbDate = dateStringToDbDate(todayDateStr);
  const graceCutoffStr = getGracePeriodExpiryCutoff(todayDateStr);
  const graceCutoffDbDate = dateStringToDbDate(graceCutoffStr);

  return prisma.$transaction(async (tx) => {
    const expiredResult = await tx.member.updateMany({
      where: {
        memberStatus: 'active',
        membershipExpiryDate: {
          lt: todayDbDate,
        },
      },
      data: {
        memberStatus: 'expired',
      },
    });

    const inactivatedResult = await tx.member.updateMany({
      where: {
        memberStatus: 'expired',
        membershipExpiryDate: {
          lt: graceCutoffDbDate,
        },
      },
      data: {
        memberStatus: 'inactive',
        inactiveSince: todayDbDate,
      },
    });

    await recordAdminActivity({
      tx,
      adminId: triggeredByAdminId,
      action: 'LIFECYCLE_EXPIRY_RUN',
      entityType: 'system',
      details: {
        businessDate: todayDateStr,
        graceCutoffDate: graceCutoffStr,
        expiredCount: expiredResult.count,
        inactivatedCount: inactivatedResult.count,
      },
    });

    return {
      businessDate: todayDateStr,
      graceCutoffDate: graceCutoffStr,
      expiredCount: expiredResult.count,
      inactivatedCount: inactivatedResult.count,
    };
  });
}
