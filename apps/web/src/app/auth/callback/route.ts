import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';
import {
  parseEmailOtpType,
  resolveAuthRedirectPath,
} from '@/lib/auth/callback';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const typeParam = searchParams.get('type');
  const authError = searchParams.get('error') || searchParams.get('error_code');
  const otpType = parseEmailOtpType(typeParam);
  const nextPath = resolveAuthRedirectPath(searchParams.get('next'), otpType);

  if (authError) {
    const signInErrorUrl = new URL('/sign-in', origin);
    signInErrorUrl.searchParams.set('auth_error', authError);
    return NextResponse.redirect(signInErrorUrl);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://127.0.0.1:54321';
  const supabaseAnonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.e30.placeholder';

  const redirectUrl = new URL(nextPath, origin);
  const response = NextResponse.redirect(redirectUrl);
  const cookieStore = await cookies();

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: Array<{ name: string; value: string; options?: Record<string, unknown> }>) {
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(
            name,
            value,
            options as Parameters<typeof response.cookies.set>[2]
          );
        });
      },
    },
  });

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return response;
    }
    // PKCE code exchange failed — log for diagnostics then fall through to token_hash
    console.warn('[auth/callback] exchangeCodeForSession failed:', error.message, '| otpType:', otpType, '| nextPath:', nextPath);
  }

  if (tokenHash && otpType) {
    const { error } = await supabase.auth.verifyOtp({
      type: otpType,
      token_hash: tokenHash,
    });
    if (!error) {
      return response;
    }
    console.warn('[auth/callback] verifyOtp failed:', error.message, '| otpType:', otpType);
  }

  // Both paths failed — redirect to sign-in with contextual error
  const isRecovery = otpType === 'recovery' || typeParam === 'recovery';
  const fallbackUrl = new URL(isRecovery ? '/forgot-password' : '/sign-in', origin);
  if (!isRecovery) {
    fallbackUrl.searchParams.set('auth_error', 'verification_failed');
  } else {
    fallbackUrl.searchParams.set('reset_error', 'link_expired');
  }
  return NextResponse.redirect(fallbackUrl);
}
