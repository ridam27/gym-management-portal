import { NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/auth/session';
import { approveMembershipSchema } from '@/lib/db';
import { handleApiError, isValidUuid } from '@/lib/api-error';
import { renewExistingMember } from '@/services/members.service';

export async function POST(request, { params }) {
  const { admin, errorResponse } = await requireAdminApi(['super_admin', 'admin']);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await params;
    if (!isValidUuid(id)) {
      return NextResponse.json({ error: 'Invalid member ID.' }, { status: 400 });
    }

    const body = await request.json();
    const parsed = approveMembershipSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid renewal payload.' },
        { status: 400 }
      );
    }

    const renewed = await renewExistingMember({
      memberId: id,
      planId: parsed.data.planId,
      paymentMethod: parsed.data.paymentMethod,
      startDate: parsed.data.startDate || null,
      paymentConfirmed: parsed.data.paymentConfirmed,
      adminId: admin.id,
    });

    return NextResponse.json({ member: renewed });
  } catch (error) {
    return handleApiError(error, 'Failed to process membership renewal.');
  }
}
