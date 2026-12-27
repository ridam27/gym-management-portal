import { NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/auth/session';
import { membershipPlanSchema } from '@/lib/db';
import { handleApiError } from '@/lib/api-error';
import { createMembershipPlan, listMembershipPlans } from '@/services/catalog.service';

export async function GET() {
  const { errorResponse } = await requireAdminApi(['super_admin', 'admin']);
  if (errorResponse) return errorResponse;

  try {
    const plans = await listMembershipPlans();
    return NextResponse.json({ plans });
  } catch (error) {
    return handleApiError(error, 'Failed to load membership plans.');
  }
}

export async function POST(request) {
  const { admin, errorResponse } = await requireAdminApi(['super_admin']);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = membershipPlanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid membership plan data.' },
        { status: 400 }
      );
    }

    const plan = await createMembershipPlan(parsed.data, admin.id);
    return NextResponse.json({ plan }, { status: 201 });
  } catch (error) {
    return handleApiError(error, 'Failed to create membership plan.');
  }
}
