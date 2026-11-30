import React from 'react';
import { GlassCard, GlassLinkButton, GlassPageContainer } from '@/components/ui/liquid';
import { CompassIcon, HeartIcon, PawIcon } from '@/components/ui/icons';

export default function NotFoundPage() {
  return (
    <GlassPageContainer size="narrow" className="py-16">
      <GlassCard variant="strong" padding="lg" className="text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[22px] bg-gradient-to-br from-[#E5F0EA] to-white text-[#245B45] border border-white/80 shadow-inner">
          <PawIcon size={28} />
        </div>
        <p className="mt-4 text-xs font-bold uppercase tracking-widest text-[#66856C]">404 • Not Found</p>
        <h1 className="mt-2 text-2xl font-black text-[#17211D]">This page wandered off</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-[#4E5D55] leading-relaxed">
          The animal profile, report, or resource you requested could not be found or is no longer available.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <GlassLinkButton href="/" variant="primary">
            <CompassIcon size={16} />
            <span>Back to Home</span>
          </GlassLinkButton>
          <GlassLinkButton href="/adoption" variant="glass">
            <HeartIcon size={16} />
            <span>Browse Adoptions</span>
          </GlassLinkButton>
        </div>
      </GlassCard>
    </GlassPageContainer>
  );
}
