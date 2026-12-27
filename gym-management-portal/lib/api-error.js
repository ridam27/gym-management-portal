import { NextResponse } from 'next/server';

/**
 * Return a safe JSON error response without leaking raw database or stack details.
 */
export function handleApiError(error, fallbackMessage = 'An unexpected server error occurred.') {
  const statusCode = error?.statusCode && Number.isInteger(error.statusCode)
    ? error.statusCode
    : 500;

  if (statusCode >= 500) {
    console.error('[admin-api-error]', error);
  }

  // Known Prisma unique constraint error
  if (error?.code === 'P2002') {
    return NextResponse.json(
      { error: 'A record with this unique value already exists.' },
      { status: 409 }
    );
  }

  // Known Prisma record not found error
  if (error?.code === 'P2025') {
    return NextResponse.json({ error: 'Requested record was not found.' }, { status: 404 });
  }

  const message =
    statusCode < 500 && error?.message ? error.message : fallbackMessage;

  return NextResponse.json({ error: message }, { status: statusCode });
}

/**
 * Validate a UUID route parameter cleanly.
 */
export function isValidUuid(value) {
  return typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
