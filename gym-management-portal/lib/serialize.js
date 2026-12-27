import { dbDateToDateString } from 'gym-portal-db/dates';

/**
 * Convert a Prisma Member record into plain JSON-serializable values for Client Components.
 */
export function serializeMember(item) {
  return {
    ...item,
    plan: item.plan ? { id: item.plan.id, name: item.plan.name } : null,
    membershipStartDate: dbDateToDateString(item.membershipStartDate),
    membershipExpiryDate: dbDateToDateString(item.membershipExpiryDate),
    paymentDate: dbDateToDateString(item.paymentDate),
    inactiveSince: dbDateToDateString(item.inactiveSince),
    createdAt: item.createdAt.toISOString(),
  };
}
