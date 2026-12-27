import { NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/auth/session';
import { adminCreateMemberSchema } from '@/lib/db';
import { handleApiError } from '@/lib/api-error';
import { createActiveMemberByAdmin } from '@/services/members.service';

export async function POST(request) {
  const { admin, errorResponse } = await requireAdminApi(['super_admin', 'admin']);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = adminCreateMemberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid member creation payload.' },
        { status: 400 }
      );
    }

    const member = await createActiveMemberByAdmin({
      ...parsed.data,
      adminId: admin.id,
    });

    return NextResponse.json({ member }, { status: 201 });
  } catch (error) {
    return handleApiError(error, 'Failed to create active member.');
  }
}
