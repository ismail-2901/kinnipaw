'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { GlassAlert, GlassButton, GlassCard, GlassLinkButton, GlassPageContainer } from '@/components/ui/liquid';
import { AlertTriangleIcon, CheckCircleIcon, KeyIcon, PawIcon, ShieldCheckIcon } from '@/components/ui/icons';

type RecoverySessionState = 'checking' | 'ready' | 'missing';

export default function ResetPasswordPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [sessionState, setSessionState] = useState<RecoverySessionState>('checking');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const hashError = hashParams.get('error_description') || hashParams.get('error');
    if (hashError) {
      setErrorMsg(hashError);
      setSessionState('missing');
      return () => {
        mounted = false;
      };
    }

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        setSessionState(data.session ? 'ready' : 'missing');
      })
      .catch(() => {
        if (!mounted) return;
        setSessionState('missing');
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === 'PASSWORD_RECOVERY' || session) {
        setSessionState('ready');
        setErrorMsg(null);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, [supabase]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    if (password.length < 8) {
      setErrorMsg('Password must be at least 8 characters.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setErrorMsg(error.message);
        return;
      }

      await supabase.auth.signOut().catch(() => undefined);
      setDone(true);
      redirectTimerRef.current = setTimeout(() => {
        router.push('/sign-in');
        router.refresh();
      }, 2500);
    } catch {
      setErrorMsg('Unable to update password. Please try again.');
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
            Set new password
          </h1>
          <p className="mt-1 text-sm text-[#4E5D55]">
            Choose a strong password for your KINNIPAW account.
          </p>
        </div>

        {errorMsg && (
          <GlassAlert tone="danger" icon={<AlertTriangleIcon size={16} />} className="mb-5">
            {errorMsg}
          </GlassAlert>
        )}

        {done ? (
          <GlassAlert tone="success" icon={<CheckCircleIcon size={16} />} className="mb-5">
            <p className="font-semibold">Password updated!</p>
            <p className="mt-1 text-sm">Redirecting you to sign in with your new password...</p>
            <div className="mt-3">
              <Link href="/sign-in" className="font-bold text-[#245B45] underline">
                Go to Sign In now →
              </Link>
            </div>
          </GlassAlert>
        ) : sessionState === 'checking' ? (
          <div className="space-y-3 py-4" aria-busy="true" aria-label="Verifying reset session">
            <div className="h-11 w-full rounded-2xl liquid-skeleton" />
            <div className="h-11 w-full rounded-2xl liquid-skeleton" />
            <div className="h-11 w-full rounded-2xl liquid-skeleton" />
          </div>
        ) : sessionState === 'missing' ? (
          <div className="space-y-4">
            <GlassAlert tone="warning" icon={<AlertTriangleIcon size={16} />}>
              <p className="font-semibold">Active reset session required</p>
              <p className="mt-1 text-sm">
                This password reset session is missing, expired, or has already been used. Request a fresh 6-digit reset code to continue.
              </p>
            </GlassAlert>
            <GlassLinkButton href="/forgot-password" variant="primary" size="lg" className="w-full">
              <KeyIcon size={17} />
              <span>Request New Reset Code</span>
            </GlassLinkButton>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="new-password" className="block text-xs font-bold uppercase tracking-wider text-[#36453E] mb-1.5">
                New password
              </label>
              <input
                id="new-password"
                type="password"
                required
                autoComplete="new-password"
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="liquid-input"
                placeholder="At least 8 characters"
              />
            </div>

            <div>
              <label htmlFor="confirm-password" className="block text-xs font-bold uppercase tracking-wider text-[#36453E] mb-1.5">
                Confirm password
              </label>
              <input
                id="confirm-password"
                type="password"
                required
                autoComplete="new-password"
                minLength={8}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="liquid-input"
                placeholder="Repeat your new password"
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
              <span>{loading ? 'Updating...' : 'Update Password'}</span>
            </GlassButton>
          </form>
        )}

        <div className="mt-6 flex items-center justify-center gap-2 rounded-2xl liquid-glass-subtle px-3 py-2.5 text-[11px] text-[#4E5D55]">
          <ShieldCheckIcon size={14} className="text-[#245B45] shrink-0" />
          <span>Protected by Supabase Auth &amp; Row-Level Security</span>
        </div>

        <p className="mt-6 text-center text-sm text-[#4E5D55]">
          Back to{' '}
          <Link href="/sign-in" className="font-bold text-[#245B45] hover:underline">
            Sign in
          </Link>
        </p>
      </GlassCard>
    </GlassPageContainer>
  );
}
