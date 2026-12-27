import { NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/auth/session';
import { prisma } from '@/lib/db';
import { isValidUuid } from '@/lib/api-error';
import { createPrivateMemberPhotoReadUrl } from '@/lib/r2';

export async function GET(_request, { params }) {
  const { errorResponse } = await requireAdminApi(['super_admin', 'admin']);
  if (errorResponse) return errorResponse;

  const { id } = await params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: 'Invalid member ID.' }, { status: 400 });
  }

  const member = await prisma.member.findUnique({
    where: { id },
    select: { profileImageKey: true },
  });

  if (!member) {
    return NextResponse.json({ error: 'Member not found.' }, { status: 404 });
  }

  if (!member.profileImageKey) {
    return NextResponse.json({ error: 'No photograph found for this member.' }, { status: 404 });
  }

  const signedUrl = await createPrivateMemberPhotoReadUrl(member.profileImageKey, 120);
  if (!signedUrl) {
    return NextResponse.json({ error: 'Storage is not configured.' }, { status: 503 });
  }

  return NextResponse.redirect(signedUrl, {
    status: 302,
    headers: {
      // Short private cache (under the 120s signed URL TTL) avoids re-hitting
      // auth + DB when switching between member tabs or list/grid views.
      'Cache-Control': 'private, max-age=60',
    },
  });
}
