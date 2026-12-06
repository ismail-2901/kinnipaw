'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { formatPasswordResetErrorMessage } from '@/lib/auth/callback';
import { OtpVerificationForm } from '@/components/auth/otp-verification-form';
import { GlassAlert, GlassButton, GlassCard, GlassPageContainer } from '@/components/ui/liquid';
import { AlertTriangleIcon, KeyIcon, PawIcon, ShieldCheckIcon } from '@/components/ui/icons';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [linkExpiredMsg] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const p = new URLSearchParams(window.location.search);
    return p.get('reset_error') === 'link_expired'
      ? 'Your previous reset link expired or was already used. Request a 6-digit reset code below.'
      : null;
  });
  const [loading, setLoading] = useState(false);
  const [otpPendingEmail, setOtpPendingEmail] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setErrorMsg('Please enter your email address.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail);
      if (error) {
        setErrorMsg(formatPasswordResetErrorMessage(error.message, error.status));
      } else {
        setOtpPendingEmail(cleanEmail);
      }
    } catch {
      setErrorMsg('Unable to connect. Please check your connection and try again.');
    } finally {
      setLoading(false);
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
            {otpPendingEmail ? 'Enter reset code' : 'Forgot your password?'}
          </h1>
          <p className="mt-1 text-sm text-[#4E5D55]">
            {otpPendingEmail
              ? 'Verify the 6-digit code from your email to choose a new password.'
              : "Enter your email and we'll send you a 6-digit reset code."}
          </p>
        </div>

        {otpPendingEmail ? (
          <OtpVerificationForm
            email={otpPendingEmail}
            purpose="recovery"
            onVerified={() => {
              router.push('/reset-password');
              router.refresh();
            }}
            onChangeEmail={() => {
              setOtpPendingEmail(null);
              setErrorMsg(null);
            }}
          />
        ) : (
          <>
            {linkExpiredMsg && (
              <GlassAlert tone="warning" icon={<AlertTriangleIcon size={16} />} className="mb-5">
                {linkExpiredMsg}
              </GlassAlert>
            )}

            {errorMsg && (
              <GlassAlert tone="danger" icon={<AlertTriangleIcon size={16} />} className="mb-5">
                {errorMsg}
              </GlassAlert>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="forgot-email" className="block text-xs font-bold uppercase tracking-wider text-[#36453E] mb-1.5">
                  Email address
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="liquid-input"
                  placeholder="guardian@example.com"
                />
              </div>

              <GlassButton
                type="submit"
                variant="primary"
                size="lg"
                disabled={loading}
                className="w-full mt-2"
              >
                <KeyIcon size={17} />
                <span>{loading ? 'Sending code...' : 'Send 6-Digit Reset Code'}</span>
              </GlassButton>
            </form>
          </>
        )}

        <div className="mt-6 flex items-center justify-center gap-2 rounded-2xl liquid-glass-subtle px-3 py-2.5 text-[11px] text-[#4E5D55]">
          <ShieldCheckIcon size={14} className="text-[#245B45] shrink-0" />
          <span>Protected by Supabase Auth &amp; Row-Level Security</span>
        </div>

        <p className="mt-6 text-center text-sm text-[#4E5D55]">
          Remembered it?{' '}
          <Link href="/sign-in" className="font-bold text-[#245B45] hover:underline">
            Sign in
          </Link>
        </p>
      </GlassCard>
    </GlassPageContainer>
  );
}
