import { NextResponse } from 'next/server';
import { destroySession } from '@/lib/session';

// Simple sign-out entry point, also used by the legacy /logout.php redirect.
export async function GET(request: Request) {
  await destroySession();
  return NextResponse.redirect(new URL('/', request.url));
}
