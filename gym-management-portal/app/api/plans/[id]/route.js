import { NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/auth/session';
import { membershipPlanSchema } from '@/lib/db';
import { handleApiError, isValidUuid } from '@/lib/api-error';
import { deleteMembershipPlan, updateMembershipPlan } from '@/services/catalog.service';

export async function PATCH(request, { params }) {
  const { admin, errorResponse } = await requireAdminApi(['super_admin']);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await params;
    if (!isValidUuid(id)) {
      return NextResponse.json({ error: 'Invalid plan ID.' }, { status: 400 });
    }

    const body = await request.json();
    const parsed = membershipPlanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid membership plan data.' },
        { status: 400 }
      );
    }

    const plan = await updateMembershipPlan(id, parsed.data, admin.id);
    return NextResponse.json({ plan });
  } catch (error) {
    return handleApiError(error, 'Failed to update membership plan.');
  }
}

export async function DELETE(_request, { params }) {
  const { admin, errorResponse } = await requireAdminApi(['super_admin']);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await params;
    if (!isValidUuid(id)) {
      return NextResponse.json({ error: 'Invalid plan ID.' }, { status: 400 });
    }

    await deleteMembershipPlan(id, admin.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, 'Failed to delete membership plan.');
  }
}
