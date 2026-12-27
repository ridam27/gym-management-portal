import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { getAuthenticatedAdmin } from '@/lib/auth/session';

/**
 * Authorize scheduled job execution via either:
 * 1. Constant-time CRON_SECRET bearer header (Vercel Cron / external scheduler), or
 * 2. An authenticated super_admin clicking manual trigger in Settings.
 */
export async function authorizeScheduledJob(request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get('authorization') || '';

  if (cronSecret && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length);
    const expected = Buffer.from(cronSecret, 'utf8');
    const provided = Buffer.from(token, 'utf8');
    if (
      expected.length === provided.length &&
      crypto.timingSafeEqual(expected, provided)
    ) {
      return { authorized: true, triggeredByAdminId: null };
    }
  }

  const session = await getAuthenticatedAdmin();
  if (session?.admin?.role === 'super_admin') {
    return { authorized: true, triggeredByAdminId: session.admin.id };
  }

  return {
    authorized: false,
    errorResponse: NextResponse.json({ error: 'Unauthorized job execution.' }, { status: 401 }),
  };
}
