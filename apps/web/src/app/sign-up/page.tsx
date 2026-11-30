'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { formatSignUpErrorMessage } from '@/lib/auth/callback';
import { GlassAlert, GlassButton, GlassCard, GlassPageContainer } from '@/components/ui/liquid';
import { AlertTriangleIcon, CheckCircleIcon, PawIcon, ShieldCheckIcon } from '@/components/ui/icons';

export default function SignUpPage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [canResend, setCanResend] = useState(false);
  const [resending, setResending] = useState(false);

  const getEmailRedirectUrl = () =>
    typeof window !== 'undefined' ? `${window.location.origin}/auth/callback?next=/animals` : undefined;

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = displayName.trim();
    if (!cleanName || cleanName.length < 2) {
      setErrorMsg('Please enter a display name with at least 2 characters.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    setCanResend(false);

    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          emailRedirectTo: getEmailRedirectUrl(),
          data: {
            display_name: cleanName,
            preferred_locale: 'en',
          },
        },
      });

      if (error) {
        setErrorMsg(formatSignUpErrorMessage(error.message, error.status));
        if (/already/i.test(error.message)) {
          setCanResend(true);
        }
      } else if (data?.session) {
        router.push('/animals');
        router.refresh();
      } else if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setErrorMsg(
          'An account with this email already exists. If it is not verified yet, you can resend the confirmation email below or sign in.'
        );
        setCanResend(true);
      } else {
        setSuccessMsg(
          `Verification link sent to ${cleanEmail}. Check your inbox (and spam folder) and click the link to activate your account.`
        );
        setCanResend(true);
      }
    } catch {
      setErrorMsg('Unable to reach registration service. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return;
    setResending(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: cleanEmail,
        options: {
          emailRedirectTo: getEmailRedirectUrl(),
        },
      });
      if (error) {
        setErrorMsg(formatSignUpErrorMessage(error.message, error.status));
      } else {
        setSuccessMsg(`Verification email re-sent to ${cleanEmail}. Please check your inbox.`);
      }
    } catch {
      setErrorMsg('Unable to resend verification email right now.');
    } finally {
      setResending(false);
    }
  };

  return (
    <GlassPageContainer size="narrow" className="flex flex-1 items-center justify-center py-10 sm:py-16">
      <GlassCard variant="strong" padding="lg" className="w-full max-w-md">
        <div className="mb-7 text-center">
          <Link
            href="/"
            className="mx-auto flex h-14 w-14 items-center justify-center rounded-[20px] bg-gradient-to-br from-[#2E7358] via-[#245B45] to-[#173D2E] text-white shadow-lg"
            aria-label="KINNIPAW Home"
          >
            <PawIcon size={26} />
          </Link>
          <h1 className="mt-4 text-2xl font-black tracking-tight text-[#17211D]">
            Create an account
          </h1>
          <p className="mt-1 text-sm text-[#4E5D55]">
            Join Bangladesh&apos;s animal care and rescue ecosystem
          </p>
        </div>

        {errorMsg && (
          <GlassAlert tone="danger" icon={<AlertTriangleIcon size={16} />} className="mb-5">
            <p>{errorMsg}</p>
            {canResend && (
              <button
                type="button"
                disabled={resending}
                onClick={handleResendConfirmation}
                className="mt-2 font-bold text-[#991B1B] underline cursor-pointer disabled:opacity-60"
              >
                {resending ? 'Sending...' : 'Resend verification email →'}
              </button>
            )}
          </GlassAlert>
        )}

        {successMsg && (
          <GlassAlert tone="success" icon={<CheckCircleIcon size={16} />} className="mb-5">
            <p>{successMsg}</p>
            <div className="mt-2 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => router.push('/sign-in')}
                className="font-bold text-[#245B45] underline cursor-pointer"
              >
                Go to Sign In →
              </button>
              {canResend && (
                <button
                  type="button"
                  disabled={resending}
                  onClick={handleResendConfirmation}
                  className="font-semibold text-[#36453E] underline cursor-pointer disabled:opacity-60"
                >
                  {resending ? 'Resending...' : 'Resend email'}
                </button>
              )}
            </div>
          </GlassAlert>
        )}

        <form onSubmit={handleSignUp} className="space-y-4">
          <div>
            <label htmlFor="signup-name" className="block text-xs font-bold uppercase tracking-wider text-[#36453E] mb-1.5">
              Display Name
            </label>
            <input
              id="signup-name"
              type="text"
              required
              autoComplete="name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="liquid-input"
              placeholder="e.g. Rahat Ahmed"
            />
          </div>

          <div>
            <label htmlFor="signup-email" className="block text-xs font-bold uppercase tracking-wider text-[#36453E] mb-1.5">
              Email address
            </label>
            <input
              id="signup-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="liquid-input"
              placeholder="guardian@example.com"
            />
          </div>

          <div>
            <label htmlFor="signup-password" className="block text-xs font-bold uppercase tracking-wider text-[#36453E] mb-1.5">
              Password
            </label>
            <input
              id="signup-password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="liquid-input"
              placeholder="Minimum 8 characters"
            />
          </div>

          <GlassButton
            type="submit"
            variant="primary"
            size="lg"
            disabled={loading}
            className="w-full mt-2"
          >
            {loading ? 'Creating account...' : 'Create Account'}
          </GlassButton>
        </form>

        <div className="mt-6 flex items-center justify-center gap-2 rounded-2xl liquid-glass-subtle px-3 py-2.5 text-[11px] text-[#4E5D55]">
          <ShieldCheckIcon size={14} className="text-[#245B45] shrink-0" />
          <span>
            By joining, you agree to our{' '}
            <Link href="/privacy" className="font-semibold text-[#245B45] hover:underline">
              Privacy Policy
            </Link>{' '}
            &amp;{' '}
            <Link href="/terms" className="font-semibold text-[#245B45] hover:underline">
              Animal Welfare Terms
            </Link>
          </span>
        </div>

        <p className="mt-6 text-center text-sm text-[#4E5D55]">
          Already have an account?{' '}
          <Link href="/sign-in" className="font-bold text-[#245B45] hover:underline">
            Sign in
          </Link>
        </p>
      </GlassCard>
    </GlassPageContainer>
  );
}
