'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { GlassAlert, GlassButton, GlassCard, GlassPageContainer } from '@/components/ui/liquid';
import { AlertTriangleIcon, LogInIcon, PawIcon, ShieldCheckIcon } from '@/components/ui/icons';

export default function SignInPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setErrorMsg(error.message);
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
            Welcome back
          </h1>
          <p className="mt-1 text-sm text-[#4E5D55]">
            Sign in to your KINNIPAW animal care ecosystem
          </p>
        </div>

        {errorMsg && (
          <GlassAlert tone="danger" icon={<AlertTriangleIcon size={16} />} className="mb-5">
            {errorMsg}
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
            <label htmlFor="signin-password" className="block text-xs font-bold uppercase tracking-wider text-[#36453E] mb-1.5">
              Password
            </label>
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
