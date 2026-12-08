import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// Whitelist allowed redirect paths to prevent open redirect attacks
const ALLOWED_REDIRECTS = ['/dashboard', '/onboarding', '/generate', '/workflows', '/settings'];

function isAllowedRedirect(path: string): boolean {
  return ALLOWED_REDIRECTS.some((allowed) => path === allowed || path.startsWith(allowed + '/') || path.startsWith(allowed + '?'));
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = searchParams.get('next') ?? '/dashboard';

  // Validate redirect path — must be relative and whitelisted
  const safePath = next.startsWith('/') && isAllowedRedirect(next) ? next : '/dashboard';

  if (code) {
    const supabase = await createClient();
    const { error, data } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // Check if user has completed onboarding
      const onboardingComplete = data.user?.user_metadata?.onboarding_complete === true;

      // New users or users who haven't completed onboarding → send to onboarding
      if (!onboardingComplete) {
        return NextResponse.redirect(`${origin}/onboarding`);
      }

      return NextResponse.redirect(`${origin}${safePath}`);
    }
  }

  // Return to login on error
  return NextResponse.redirect(`${origin}/login?error=auth_error`);
}
