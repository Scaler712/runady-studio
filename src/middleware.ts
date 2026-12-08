import { type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';

export async function middleware(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    // Exclude static files and API upload routes (FormData body consumption issue)
    '/((?!_next/static|_next/image|favicon.ico|api/workflows/upload|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
