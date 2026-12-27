import { NextResponse } from 'next/server';
import { authorizeScheduledJob } from '@/lib/cron-auth';
import { handleApiError } from '@/lib/api-error';
import { runDailyMembershipLifecycle } from '@/services/lifecycle.service';

async function handle(request) {
  const { authorized, triggeredByAdminId, errorResponse } = await authorizeScheduledJob(request);
  if (!authorized) return errorResponse;

  try {
    const result = await runDailyMembershipLifecycle({ triggeredByAdminId });
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    return handleApiError(error, 'Failed to run membership lifecycle job.');
  }
}

export async function GET(request) {
  return handle(request);
}

export async function POST(request) {
  return handle(request);
}
