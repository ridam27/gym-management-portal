import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminApi } from '@/lib/auth/session';
import { handleApiError } from '@/lib/api-error';
import { bulkDeleteNonActiveMembers } from '@/services/members.service';

const nonActiveStatusSchema = z.enum(['expired', 'inactive']);

const bulkDeleteSchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('ids'),
    status: nonActiveStatusSchema,
    ids: z.array(z.string().uuid()).min(1).max(100),
  }),
  z.object({
    mode: z.literal('all'),
    status: nonActiveStatusSchema,
    search: z.string().trim().max(120).optional(),
  }),
]);

export async function POST(request) {
  const { admin, errorResponse } = await requireAdminApi(['super_admin']);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = bulkDeleteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid bulk delete request.' },
        { status: 400 }
      );
    }

    const result = await bulkDeleteNonActiveMembers({
      ...parsed.data,
      adminId: admin.id,
    });

    return NextResponse.json({ ok: true, result });
  } catch (error) {
    return handleApiError(error, 'Failed to bulk delete members.');
  }
}
