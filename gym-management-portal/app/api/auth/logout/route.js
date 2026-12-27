import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/auth/supabase';
import { getAuthenticatedAdmin } from '@/lib/auth/session';
import { recordAdminActivity } from '@/lib/audit';

export async function POST() {
  const session = await getAuthenticatedAdmin();
  const supabase = await createSupabaseServerClient();

  if (session?.admin) {
    await recordAdminActivity({
      adminId: session.admin.id,
      action: 'ADMIN_LOGOUT',
      entityType: 'admin_profile',
      entityId: session.admin.id,
    });
  }

  await supabase.auth.signOut();
  return NextResponse.json({ ok: true });
}
