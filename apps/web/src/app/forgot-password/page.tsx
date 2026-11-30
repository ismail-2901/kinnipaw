'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { formatPasswordResetErrorMessage } from '@/lib/auth/callback';
import { GlassAlert, GlassButton, GlassCard, GlassPageContainer } from '@/components/ui/liquid';
import { AlertTriangleIcon, CheckCircleIcon, KeyIcon, PawIcon, ShieldCheckIcon } from '@/components/ui/icons';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [linkExpiredMsg] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const p = new URLSearchParams(window.location.search);
    return p.get('reset_error') === 'link_expired'
      ? 'Your reset link has expired or was already used. Request a new one below.'
      : null;
  });
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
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
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      });
      if (error) {
        setErrorMsg(formatPasswordResetErrorMessage(error.message, error.status));
      } else {
        setSent(true);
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
            Forgot your password?
          </h1>
          <p className="mt-1 text-sm text-[#4E5D55]">
            Enter your email and we&apos;ll send you a reset link.
          </p>
        </div>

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

        {sent ? (
          <GlassAlert tone="success" icon={<CheckCircleIcon size={16} />} className="mb-5">
            <p className="font-semibold">Check your inbox!</p>
            <p className="mt-1 text-sm">
              If an account exists for <strong>{email.trim().toLowerCase()}</strong>, a password reset link has been sent. Check your inbox and spam folder.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => {
                  setSent(false);
                  setErrorMsg(null);
                }}
                className="font-bold text-[#245B45] underline cursor-pointer"
              >
                Use a different email
              </button>
              <Link href="/sign-in" className="font-semibold text-[#36453E] underline">
                Back to Sign In →
              </Link>
            </div>
          </GlassAlert>
        ) : (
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
              <span>{loading ? 'Sending...' : 'Send Reset Link'}</span>
            </GlassButton>
          </form>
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
