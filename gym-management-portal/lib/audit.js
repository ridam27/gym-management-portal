import { prisma } from '@/lib/db';

/**
 * Write an audit trail event without storing unnecessary personal data.
 */
export async function recordAdminActivity({
  tx = prisma,
  adminId = null,
  action,
  entityType,
  entityId = null,
  details = null,
}) {
  return tx.adminActivityLog.create({
    data: {
      adminId,
      action,
      entityType,
      entityId: entityId ? String(entityId) : null,
      details: details ?? undefined,
    },
  });
}
