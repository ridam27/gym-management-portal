import {
  prisma,
  calculateMembershipDates,
  dateStringToDbDate,
  dbDateToDateString,
  getTodayDateString,
  normalizeMobileNumber,
} from '@/lib/db';
import { recordAdminActivity } from '@/lib/audit';
import { deleteR2Object } from '@/lib/r2';

/**
 * List members filtered by status (active, expired, inactive, or all) with search and pagination.
 */
export async function listMembers({
  status = 'active',
  search = '',
  page = 1,
  pageSize = 20,
} = {}) {
  const safePage = Math.max(1, Number(page) || 1);
  const safePageSize = Math.min(50, Math.max(1, Number(pageSize) || 20));
  const trimmedSearch = search.trim();

  const where = {};
  if (status === 'active') {
    where.memberStatus = 'active';
  } else if (status === 'expired') {
    where.memberStatus = 'expired';
  } else if (status === 'inactive') {
    where.memberStatus = 'inactive';
  }

  if (trimmedSearch) {
    where.OR = [
      { fullName: { contains: trimmedSearch, mode: 'insensitive' } },
      { email: { contains: trimmedSearch, mode: 'insensitive' } },
      { mobileNumber: { contains: trimmedSearch } },
    ];
  }

  const [items, total] = await Promise.all([
    prisma.member.findMany({
      where,
      orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
      skip: (safePage - 1) * safePageSize,
      take: safePageSize,
      include: {
        plan: { select: { id: true, name: true } },
        approvedBy: { select: { id: true, name: true } },
      },
    }),
    prisma.member.count({ where }),
  ]);

  return {
    items,
    total,
    page: safePage,
    pageSize: safePageSize,
    totalPages: Math.max(1, Math.ceil(total / safePageSize)),
  };
}

/**
 * Complete an immediate in-person renewal or reactivation on an existing member record.
 * Never creates a duplicate member row.
 */
export async function renewExistingMember({
  memberId,
  planId,
  paymentMethod,
  startDate: customStartDateStr = null,
  paymentConfirmed,
  adminId,
}) {
  if (!paymentConfirmed) {
    const err = new Error('Confirm that in-person payment has been received before renewing.');
    err.statusCode = 400;
    throw err;
  }

  const todayDateStr = getTodayDateString();
  const todayDbDate = dateStringToDbDate(todayDateStr);
  const now = new Date();

  return prisma.$transaction(async (tx) => {
    const plan = await tx.membershipPlan.findUnique({ where: { id: planId } });
    if (!plan || !plan.isActive) {
      const err = new Error('Selected membership plan is unavailable or inactive.');
      err.statusCode = 400;
      throw err;
    }

    const member = await tx.member.findUnique({ where: { id: memberId } });
    if (!member) {
      const err = new Error('Member record not found.');
      err.statusCode = 404;
      throw err;
    }

    const currentExpiryDateStr = dbDateToDateString(member.membershipExpiryDate);
    const { startDate, expiryDate, startDateStr, expiryDateStr } = calculateMembershipDates({
      todayDateStr,
      customStartDateStr,
      currentExpiryDateStr,
      memberStatus: member.memberStatus,
      durationValue: plan.durationValue,
      durationUnit: plan.durationUnit,
    });

    const updated = await tx.member.update({
      where: { id: member.id },
      data: {
        memberStatus: 'active',
        planId: plan.id,
        membershipStartDate: startDate,
        membershipExpiryDate: expiryDate,
        paymentStatus: 'paid',
        paymentMethod,
        paymentDate: todayDbDate,
        approvedById: adminId,
        approvedAt: now,
        inactiveSince: null,
      },
      include: {
        plan: true,
        approvedBy: { select: { id: true, name: true } },
      },
    });

    await recordAdminActivity({
      tx,
      adminId,
      action: member.memberStatus === 'inactive' ? 'MEMBER_REACTIVATED' : 'MEMBERSHIP_RENEWED',
      entityType: 'member',
      entityId: member.id,
      details: {
        planId: plan.id,
        planName: plan.name,
        paymentMethod,
        startDate: startDateStr,
        expiryDate: expiryDateStr,
      },
    });

    return updated;
  });
}

/**
 * Create a new member directly in the Active Members list from the Admin Panel.
 * Enforces normalized mobile uniqueness, authoritative plan pricing/duration, and cleans up orphaned R2 photos on failure.
 */
export async function createActiveMemberByAdmin({
  fullName,
  email,
  countryCode,
  mobileNumber,
  profileImageKey = null,
  planId,
  paymentMethod,
  startDate: customStartDateStr = null,
  paymentConfirmed,
  adminId,
}) {
  if (!paymentConfirmed) {
    const err = new Error('Confirm that in-person payment has been received before creating member.');
    err.statusCode = 400;
    throw err;
  }

  let normalizedMobile;
  try {
    normalizedMobile = normalizeMobileNumber(countryCode, mobileNumber);
  } catch (err) {
    await deleteUnownedMemberPhoto(profileImageKey);
    const error = new Error(err.message);
    error.statusCode = 400;
    throw error;
  }

  const todayDateStr = getTodayDateString();
  const todayDbDate = dateStringToDbDate(todayDateStr);
  const now = new Date();

  try {
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.member.findUnique({
        where: { mobileNumber: normalizedMobile },
        select: { id: true, memberStatus: true },
      });

      if (existing) {
        const err = new Error(
          `A member with this mobile number already exists (status: ${existing.memberStatus}). Search and renew their existing record instead.`
        );
        err.statusCode = 409;
        throw err;
      }

      const plan = await tx.membershipPlan.findUnique({ where: { id: planId } });
      if (!plan || !plan.isActive) {
        const err = new Error('Selected membership plan is unavailable or inactive.');
        err.statusCode = 400;
        throw err;
      }

      const { startDate, expiryDate, startDateStr, expiryDateStr } = calculateMembershipDates({
        todayDateStr,
        customStartDateStr,
        memberStatus: 'new',
        durationValue: plan.durationValue,
        durationUnit: plan.durationUnit,
      });

      const created = await tx.member.create({
        data: {
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          mobileNumber: normalizedMobile,
          profileImageKey: profileImageKey || null,
          memberStatus: 'active',
          planId: plan.id,
          membershipStartDate: startDate,
          membershipExpiryDate: expiryDate,
          paymentStatus: 'paid',
          paymentMethod,
          paymentDate: todayDbDate,
          approvedById: adminId,
          approvedAt: now,
          inactiveSince: null,
        },
        include: {
          plan: true,
          approvedBy: { select: { id: true, name: true } },
        },
      });

      await recordAdminActivity({
        tx,
        adminId,
        action: 'MEMBER_CREATED_ACTIVE',
        entityType: 'member',
        entityId: created.id,
        details: {
          planId: plan.id,
          planName: plan.name,
          paymentMethod,
          startDate: startDateStr,
          expiryDate: expiryDateStr,
        },
      });

      return created;
    });
  } catch (err) {
    await deleteUnownedMemberPhoto(profileImageKey);
    if (err?.code === 'P2002') {
      const conflict = new Error(
        'A member with this mobile number already exists. Search and renew their existing record instead.'
      );
      conflict.statusCode = 409;
      throw conflict;
    }
    throw err;
  }
}

/**
 * Only delete an uploaded R2 photo key if no existing member record references it.
 * Prevents a crafted request (e.g. duplicate mobile conflict) from deleting another member's photo.
 */
async function deleteUnownedMemberPhoto(profileImageKey) {
  if (!profileImageKey) return;
  try {
    const owner = await prisma.member.findFirst({
      where: { profileImageKey },
      select: { id: true },
    });
    if (!owner) {
      await deleteR2Object({ objectKey: profileImageKey });
    }
  } catch {
    // Cleanup is best-effort after create failure.
  }
}

/**
 * Permanently delete a single member record (active, expired, or inactive) and its private R2 photo.
 * Deletes the R2 object before removing the DB row so storage failures do not orphan files.
 */
export async function deleteMemberById({ memberId, adminId }) {
  const member = await prisma.member.findUnique({
    where: { id: memberId },
    select: {
      id: true,
      memberStatus: true,
      profileImageKey: true,
    },
  });

  if (!member) {
    const err = new Error('Member record not found.');
    err.statusCode = 404;
    throw err;
  }

  if (member.profileImageKey) {
    await deleteR2Object({ objectKey: member.profileImageKey });
  }

  await prisma.$transaction(async (tx) => {
    await tx.member.delete({ where: { id: member.id } });
    await recordAdminActivity({
      tx,
      adminId,
      action: 'MEMBER_DELETED',
      entityType: 'member',
      entityId: member.id,
      details: {
        memberStatus: member.memberStatus,
      },
    });
  });

  return { id: member.id, memberStatus: member.memberStatus };
}

/**
 * Permanently bulk-delete expired or inactive members (never active members).
 * Uses status-scoped deleteMany after R2 cleanup so concurrent renewals are never deleted.
 */
export async function bulkDeleteNonActiveMembers({
  mode,
  status,
  ids = [],
  search = '',
  adminId,
}) {
  if (status !== 'expired' && status !== 'inactive') {
    const err = new Error('Bulk delete is only permitted for expired or inactive members.');
    err.statusCode = 400;
    throw err;
  }

  const trimmedSearch = String(search || '').trim();
  const where =
    mode === 'all'
      ? {
          memberStatus: status,
          ...(trimmedSearch
            ? {
                OR: [
                  { fullName: { contains: trimmedSearch, mode: 'insensitive' } },
                  { email: { contains: trimmedSearch, mode: 'insensitive' } },
                  { mobileNumber: { contains: trimmedSearch } },
                ],
              }
            : {}),
        }
      : { id: { in: ids }, memberStatus: status };

  const targets = await prisma.member.findMany({
    where,
    select: {
      id: true,
      profileImageKey: true,
    },
  });

  let deletedCount = 0;
  let failedCount = 0;

  for (const member of targets) {
    try {
      if (member.profileImageKey) {
        await deleteR2Object({ objectKey: member.profileImageKey });
      }
      const res = await prisma.member.deleteMany({
        where: {
          id: member.id,
          memberStatus: status,
        },
      });
      if (res.count > 0) {
        deletedCount += 1;
      }
    } catch (error) {
      failedCount += 1;
      console.error('Bulk delete skipped member due to R2/DB error:', error?.message || error);
    }
  }

  await recordAdminActivity({
    adminId,
    action: 'MEMBERS_BULK_DELETED',
    entityType: 'member',
    details: {
      status,
      mode,
      filtered: Boolean(trimmedSearch),
      eligibleCount: targets.length,
      deletedCount,
      failedCount,
    },
  });

  return {
    status,
    mode,
    eligibleCount: targets.length,
    deletedCount,
    failedCount,
  };
}
