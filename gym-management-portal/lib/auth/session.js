import { cache } from 'react';
import { redirect } from 'next/navigation';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { createSupabaseServerClient } from './supabase';

/**
 * Verify the current session with Supabase Auth and load the matching active AdminProfile.
 * Wrapped in React cache() so nested Server Components in the same render pass share one lookup.
 * Returns { authUser, admin, failureReason } for clear diagnostics.
 */
export const getAuthenticatedAdminDetailed = cache(async function getAuthenticatedAdminDetailed() {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      if (error) {
        console.warn('[auth-session] Supabase getUser failed:', error.message);
      }
      return { authUser: null, admin: null, failureReason: 'no_auth_session' };
    }

    const admin = await prisma.adminProfile.findUnique({
      where: { authUserId: user.id },
      select: {
        id: true,
        authUserId: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
      },
    });

    if (!admin || !admin.isActive) {
      return { authUser: user, admin: null, failureReason: 'not_provisioned' };
    }

    return { authUser: user, admin, failureReason: null };
  } catch (err) {
    console.error('[auth-session] Failed to verify admin session:', err);
    return { authUser: null, admin: null, failureReason: 'server_error' };
  }
});

/**
 * Verify the current session with Supabase Auth and load the matching active AdminProfile.
 */
export async function getAuthenticatedAdmin() {
  const result = await getAuthenticatedAdminDetailed();
  if (!result.admin) return null;
  return { authUser: result.authUser, admin: result.admin };
}

/**
 * Server Component guard: verifies active admin profile and optional allowed roles.
 */
export async function requireAdmin(allowedRoles = ['super_admin', 'admin']) {
  const session = await getAuthenticatedAdmin();
  if (!session) {
    redirect('/login?reason=session_expired');
  }

  if (!allowedRoles.includes(session.admin.role)) {
    redirect('/?error=insufficient_permissions');
  }

  return session.admin;
}

/**
 * API Route Handler guard: independently verifies session, active status, and role.
 */
export async function requireAdminApi(allowedRoles = ['super_admin', 'admin']) {
  const session = await getAuthenticatedAdmin();
  if (!session) {
    return {
      admin: null,
      errorResponse: NextResponse.json(
        { error: 'Authentication required. Your session may have expired.' },
        { status: 401 }
      ),
    };
  }

  if (!allowedRoles.includes(session.admin.role)) {
    return {
      admin: null,
      errorResponse: NextResponse.json(
        { error: 'You do not have permission to perform this action.' },
        { status: 403 }
      ),
    };
  }

  return { admin: session.admin, errorResponse: null };
}
