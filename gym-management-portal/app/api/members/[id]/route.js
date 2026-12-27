import { NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/auth/session';
import { handleApiError, isValidUuid } from '@/lib/api-error';
import { deleteMemberById } from '@/services/members.service';

export async function DELETE(_request, { params }) {
  const { admin, errorResponse } = await requireAdminApi(['super_admin']);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await params;
    if (!isValidUuid(id)) {
      return NextResponse.json({ error: 'Invalid member ID.' }, { status: 400 });
    }

    const deleted = await deleteMemberById({
      memberId: id,
      adminId: admin.id,
    });

    return NextResponse.json({ ok: true, deleted });
  } catch (error) {
    return handleApiError(error, 'Failed to delete member.');
  }
}
