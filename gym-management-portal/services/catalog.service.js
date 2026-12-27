import { unstable_cache, revalidateTag } from 'next/cache';
import { prisma } from '@/lib/db';
import { recordAdminActivity } from '@/lib/audit';

const ACTIVE_PLANS_CACHE_TAG = 'active-membership-plans';

export async function listMembershipPlans() {
  return prisma.membershipPlan.findMany({
    orderBy: [{ price: 'asc' }, { createdAt: 'asc' }],
  });
}

/**
 * Return serialized active membership plans cached on the server and
 * invalidated immediately whenever plans are created, updated, or deleted.
 */
export const getActiveMembershipPlans = unstable_cache(
  async () => {
    const plans = await prisma.membershipPlan.findMany({
      where: { isActive: true },
      orderBy: [{ price: 'asc' }, { createdAt: 'asc' }],
      select: {
        id: true,
        name: true,
        description: true,
        price: true,
        durationValue: true,
        durationUnit: true,
        isActive: true,
      },
    });
    return plans.map((p) => ({
      ...p,
      price: p.price.toString(),
    }));
  },
  [ACTIVE_PLANS_CACHE_TAG],
  {
    tags: [ACTIVE_PLANS_CACHE_TAG],
    revalidate: 300,
  }
);

export async function createMembershipPlan(data, adminId) {
  const created = await prisma.$transaction(async (tx) => {
    const plan = await tx.membershipPlan.create({
      data: {
        name: data.name,
        description: data.description,
        price: data.price,
        durationValue: data.durationValue,
        durationUnit: data.durationUnit,
        isActive: data.isActive,
      },
    });

    await recordAdminActivity({
      tx,
      adminId,
      action: 'PLAN_CREATED',
      entityType: 'membership_plan',
      entityId: plan.id,
      details: { name: plan.name, isActive: plan.isActive },
    });

    return plan;
  });

  revalidateTag(ACTIVE_PLANS_CACHE_TAG);
  return created;
}

export async function updateMembershipPlan(id, data, adminId) {
  const updated = await prisma.$transaction(async (tx) => {
    const plan = await tx.membershipPlan.update({
      where: { id },
      data: {
        name: data.name,
        description: data.description,
        price: data.price,
        durationValue: data.durationValue,
        durationUnit: data.durationUnit,
        isActive: data.isActive,
      },
    });

    await recordAdminActivity({
      tx,
      adminId,
      action: 'PLAN_UPDATED',
      entityType: 'membership_plan',
      entityId: plan.id,
      details: { name: plan.name, isActive: plan.isActive },
    });

    return plan;
  });

  revalidateTag(ACTIVE_PLANS_CACHE_TAG);
  return updated;
}

export async function deleteMembershipPlan(id, adminId) {
  const deleted = await prisma.$transaction(async (tx) => {
    const assignedCount = await tx.member.count({
      where: { planId: id },
    });
    if (assignedCount > 0) {
      const err = new Error(
        'Cannot delete a plan currently assigned to members. Mark it inactive instead.'
      );
      err.statusCode = 409;
      throw err;
    }

    const plan = await tx.membershipPlan.delete({ where: { id } });
    await recordAdminActivity({
      tx,
      adminId,
      action: 'PLAN_DELETED',
      entityType: 'membership_plan',
      entityId: id,
      details: { name: plan.name },
    });

    return plan;
  });

  revalidateTag(ACTIVE_PLANS_CACHE_TAG);
  return deleted;
}
