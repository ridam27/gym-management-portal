import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminApi } from '@/lib/auth/session';
import { adminRoleSchema, prisma } from '@/lib/db';
import { handleApiError, isValidUuid } from '@/lib/api-error';
import { recordAdminActivity } from '@/lib/audit';

const updateAdminSchema = z
  .object({
    role: adminRoleSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .refine(
    (data) => data.role !== undefined || data.isActive !== undefined,
    'Provide at least one field (role or isActive) to update.'
  );

export async function PATCH(request, { params }) {
  const { admin, errorResponse } = await requireAdminApi(['super_admin']);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await params;
    if (!isValidUuid(id)) {
      return NextResponse.json({ error: 'Invalid admin ID.' }, { status: 400 });
    }

    const body = await request.json();
    const parsed = updateAdminSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid update data.' },
        { status: 400 }
      );
    }

    if (id === admin.id && parsed.data.isActive === false) {
      return NextResponse.json(
        { error: 'You cannot deactivate your own administrator account.' },
        { status: 400 }
      );
    }

    if (id === admin.id && parsed.data.role && parsed.data.role !== 'super_admin') {
      return NextResponse.json(
        { error: 'You cannot demote your own super_admin role.' },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const target = await tx.adminProfile.update({
        where: { id },
        data: {
          role: parsed.data.role,
          isActive: parsed.data.isActive,
        },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          isActive: true,
          createdAt: true,
        },
      });

      await recordAdminActivity({
        tx,
        adminId: admin.id,
        action: 'ADMIN_UPDATED',
        entityType: 'admin_profile',
        entityId: target.id,
        details: { role: target.role, isActive: target.isActive },
      });

      return target;
    });

    return NextResponse.json({ admin: updated });
  } catch (error) {
    return handleApiError(error, 'Failed to update administrator.');
  }
}
