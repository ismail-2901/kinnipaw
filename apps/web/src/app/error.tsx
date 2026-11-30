'use client';

import React from 'react';
import { GlassButton, GlassCard, GlassLinkButton, GlassPageContainer } from '@/components/ui/liquid';
import { AlertTriangleIcon } from '@/components/ui/icons';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <GlassPageContainer size="narrow" className="py-16">
      <GlassCard variant="strong" padding="lg" className="text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/12 text-red-700 border border-red-500/25">
          <AlertTriangleIcon size={26} />
        </div>
        <h2 className="mt-4 text-xl font-extrabold text-[#17211D]">Something went wrong</h2>
        <p className="mt-2 text-sm text-[#4E5D55]">
          We ran into an unexpected hiccup while loading this view. Please try refreshing.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <GlassButton variant="primary" onClick={reset}>
            Try Again
          </GlassButton>
          <GlassLinkButton href="/" variant="glass">
            Return Home
          </GlassLinkButton>
        </div>
      </GlassCard>
    </GlassPageContainer>
  );
}
