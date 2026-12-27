import { NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/auth/session';
import { memberPhotoPresignSchema } from '@/lib/db';
import { handleApiError } from '@/lib/api-error';
import { createMemberPhotoUploadPresign, isR2Configured } from '@/lib/r2';

export async function POST(request) {
  const { errorResponse } = await requireAdminApi(['super_admin', 'admin']);
  if (errorResponse) return errorResponse;

  try {
    if (!isR2Configured()) {
      return NextResponse.json(
        { error: 'Cloudflare R2 credentials are not configured on the server.' },
        { status: 503 }
      );
    }

    const body = await request.json();
    const parsed = memberPhotoPresignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid member photo request.' },
        { status: 400 }
      );
    }

    const { key, uploadUrl } = await createMemberPhotoUploadPresign(parsed.data);
    return NextResponse.json({ key, uploadUrl });
  } catch (error) {
    return handleApiError(error, 'Failed to generate member photo upload URL.');
  }
}
