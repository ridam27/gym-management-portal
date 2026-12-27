import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminApi } from '@/lib/auth/session';
import { createSupabaseAdminClient } from '@/lib/auth/supabase';
import { adminRoleSchema, prisma } from '@/lib/db';
import { handleApiError } from '@/lib/api-error';
import { recordAdminActivity } from '@/lib/audit';

const createAdminSchema = z.object({
  email: z.string().trim().toLowerCase().email('Valid email is required.'),
  name: z.string().trim().min(2, 'Name is required.').max(100),
  role: adminRoleSchema,
  password: z.string().min(10, 'Initial password must be at least 10 characters.').max(128),
});

export async function GET() {
  const { errorResponse } = await requireAdminApi(['super_admin']);
  if (errorResponse) return errorResponse;

  try {
    const admins = await prisma.adminProfile.findMany({
      orderBy: [{ createdAt: 'asc' }],
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });
    return NextResponse.json({ admins });
  } catch (error) {
    return handleApiError(error, 'Failed to fetch admin accounts.');
  }
}

export async function POST(request) {
  const { admin, errorResponse } = await requireAdminApi(['super_admin']);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createAdminSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid admin details.' },
        { status: 400 }
      );
    }

    const existing = await prisma.adminProfile.findUnique({
      where: { email: parsed.data.email },
    });
    if (existing) {
      return NextResponse.json(
        { error: 'An administrator with this email already exists.' },
        { status: 409 }
      );
    }

    const supabaseAdmin = createSupabaseAdminClient();
    const { data: createdAuth, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: parsed.data.email,
      password: parsed.data.password,
      email_confirm: true,
      user_metadata: { name: parsed.data.name },
    });

    if (authError || !createdAuth?.user) {
      console.warn('[admins-api] Failed to provision auth user:', authError?.message);
      return NextResponse.json(
        { error: 'Failed to provision authentication account for this email.' },
        { status: 400 }
      );
    }

    let profile;
    try {
      profile = await prisma.$transaction(async (tx) => {
        const created = await tx.adminProfile.create({
          data: {
            authUserId: createdAuth.user.id,
            email: parsed.data.email,
            name: parsed.data.name,
            role: parsed.data.role,
            isActive: true,
          },
        });

        await recordAdminActivity({
          tx,
          adminId: admin.id,
          action: 'ADMIN_PROVISIONED',
          entityType: 'admin_profile',
          entityId: created.id,
          details: { role: created.role },
        });

        return created;
      });
    } catch (dbErr) {
      await supabaseAdmin.auth.admin.deleteUser(createdAuth.user.id).catch(() => {});
      throw dbErr;
    }

    return NextResponse.json({
      admin: {
        id: profile.id,
        email: profile.email,
        name: profile.name,
        role: profile.role,
        isActive: profile.isActive,
        createdAt: profile.createdAt,
      },
    }, { status: 201 });
  } catch (error) {
    return handleApiError(error, 'Failed to create administrator.');
  }
}
