import React from 'react';
import { GlassPageContainer } from '@/components/ui/liquid';

export default function GlobalLoading() {
  return (
    <GlassPageContainer>
      <div className="space-y-6" aria-busy="true" aria-label="Loading content">
        <div className="h-44 w-full rounded-[28px] liquid-glass liquid-skeleton" />
        <div className="flex gap-2">
          <div className="h-9 w-24 rounded-full liquid-glass liquid-skeleton" />
          <div className="h-9 w-28 rounded-full liquid-glass liquid-skeleton" />
          <div className="h-9 w-24 rounded-full liquid-glass liquid-skeleton" />
        </div>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-60 rounded-[24px] liquid-glass liquid-skeleton" />
          ))}
        </div>
      </div>
    </GlassPageContainer>
  );
}
