'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { formatSignUpErrorMessage, isUnconfirmedEmailError } from '@/lib/auth/callback';
import { OtpVerificationForm } from '@/components/auth/otp-verification-form';
import { GlassAlert, GlassButton, GlassCard, GlassPageContainer } from '@/components/ui/liquid';
import { AlertTriangleIcon, CheckCircleIcon, LogInIcon, PawIcon, ShieldCheckIcon } from '@/components/ui/icons';

export default function SignInPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [otpPendingEmail, setOtpPendingEmail] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const authError = params.get('auth_error');
    if (authError) {
      setErrorMsg(
        authError === 'otp_expired'
          ? 'Your verification link has expired. Enter your email below or sign up again to request a new link.'
          : 'Email verification link could not be completed. Please sign in or request a new verification link.'
      );
    }
  }, []);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    setLoading(true);
    setErrorMsg(null);
    setInfoMsg(null);
    setNeedsVerification(false);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (error) {
        setErrorMsg(error.message);
        if (isUnconfirmedEmailError(error.message)) {
          setNeedsVerification(true);
        }
      } else {
        router.push('/animals');
        router.refresh();
      }
    } catch {
      setErrorMsg('Unable to connect to authentication service. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return;
    setResending(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: cleanEmail,
      });
      if (error) {
        setErrorMsg(formatSignUpErrorMessage(error.message, error.status));
      } else {
        setNeedsVerification(false);
        setOtpPendingEmail(cleanEmail);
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
            {otpPendingEmail ? 'Verify your email' : 'Welcome back'}
          </h1>
          <p className="mt-1 text-sm text-[#4E5D55]">
            {otpPendingEmail
              ? 'Enter the 6-digit code sent to your inbox to activate your account'
              : 'Sign in to your KINNIPAW animal care ecosystem'}
          </p>
        </div>

        {otpPendingEmail ? (
          <OtpVerificationForm
            email={otpPendingEmail}
            purpose="signup"
            onVerified={(hasSession) => {
              if (hasSession) {
                router.push('/animals');
                router.refresh();
              } else {
                setOtpPendingEmail(null);
                setInfoMsg('Email verified! You can now sign in with your password.');
              }
            }}
            onChangeEmail={() => {
              setOtpPendingEmail(null);
              setErrorMsg(null);
            }}
          />
        ) : (
          <>
            {errorMsg && (
              <GlassAlert tone="danger" icon={<AlertTriangleIcon size={16} />} className="mb-5">
                <p>{errorMsg}</p>
                {needsVerification && email.trim() && (
                  <button
                    type="button"
                    disabled={resending}
                    onClick={handleResendVerification}
                    className="mt-2 font-bold text-[#991B1B] underline cursor-pointer disabled:opacity-60"
                  >
                    {resending ? 'Sending code...' : 'Verify with 6-digit email code →'}
                  </button>
                )}
              </GlassAlert>
            )}

            {infoMsg && (
              <GlassAlert tone="success" icon={<CheckCircleIcon size={16} />} className="mb-5">
                {infoMsg}
              </GlassAlert>
            )}

            <form onSubmit={handleSignIn} className="space-y-4">
              <div>
                <label htmlFor="signin-email" className="block text-xs font-bold uppercase tracking-wider text-[#36453E] mb-1.5">
                  Email address
                </label>
                <input
                  id="signin-email"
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
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="signin-password" className="block text-xs font-bold uppercase tracking-wider text-[#36453E]">
                    Password
                  </label>
                  <Link href="/forgot-password" className="text-xs font-semibold text-[#245B45] hover:underline">
                    Forgot password?
                  </Link>
                </div>
                <input
                  id="signin-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="liquid-input"
                  placeholder="••••••••"
                />
              </div>

              <GlassButton
                type="submit"
                variant="primary"
                size="lg"
                disabled={loading}
                className="w-full mt-2"
              >
                <LogInIcon size={17} />
                <span>{loading ? 'Signing in...' : 'Sign In'}</span>
              </GlassButton>
            </form>
          </>
        )}

        <div className="mt-6 flex items-center justify-center gap-2 rounded-2xl liquid-glass-subtle px-3 py-2.5 text-[11px] text-[#4E5D55]">
          <ShieldCheckIcon size={14} className="text-[#245B45] shrink-0" />
          <span>Protected by Supabase Auth &amp; Row-Level Security</span>
        </div>

        <p className="mt-6 text-center text-sm text-[#4E5D55]">
          Do not have an account?{' '}
          <Link href="/sign-up" className="font-bold text-[#245B45] hover:underline">
            Register here
          </Link>
        </p>
      </GlassCard>
    </GlassPageContainer>
  );
}
