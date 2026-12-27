import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/auth/supabase';
import { getAuthenticatedAdminDetailed } from '@/lib/auth/session';
import { recordAdminActivity } from '@/lib/audit';

/**
 * Called immediately after Supabase password sign-in to verify an active admin_profiles record
 * and write an ADMIN_LOGIN audit event.
 */
export async function POST() {
  const { admin, failureReason } = await getAuthenticatedAdminDetailed();

  if (!admin) {
    if (failureReason === 'server_error') {
      return NextResponse.json(
        { error: 'Server error while verifying administrator profile. Check database connection and server logs.' },
        { status: 500 }
      );
    }

    if (failureReason === 'no_auth_session') {
      return NextResponse.json(
        { error: 'Authentication cookie was not received. Please refresh and sign in again.' },
        { status: 401 }
      );
    }

    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
    return NextResponse.json(
      { error: 'Your account is not provisioned as an active administrator.' },
      { status: 403 }
    );
  }

  await recordAdminActivity({
    adminId: admin.id,
    action: 'ADMIN_LOGIN',
    entityType: 'admin_profile',
    entityId: admin.id,
    details: { role: admin.role },
  });

  return NextResponse.json({
    admin: {
      id: admin.id,
      name: admin.name,
      role: admin.role,
    },
  });
}
