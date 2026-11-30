import React from 'react';
import Link from 'next/link';
import { PawIcon, ShieldCheckIcon } from '@/components/ui/icons';

export function AppFooter() {
  return (
    <footer className="mx-auto mt-8 w-full max-w-6xl px-4 sm:px-6 pb-24 lg:pb-10">
      <div className="liquid-glass rounded-[28px] px-6 py-7 sm:px-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="max-w-md">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#2E7358] to-[#173D2E] text-white">
                <PawIcon size={16} />
              </span>
              <span className="text-base font-black tracking-tight text-[#17211D]">
                KINNI<span className="text-[#245B45]">PAW</span>
              </span>
              <span className="rounded-full bg-[#245B45]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#245B45]">
                Bangladesh
              </span>
            </div>
            <p className="mt-2.5 text-xs text-[#4E5D55] leading-relaxed">
              One Platform. Every Animal. One Connected Ecosystem. Responsible companion care,
              lawful adoption, lost-and-found privacy protection, and community rescue coordination.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-[#36453E]">
            <Link href="/feed" className="hover:text-[#245B45] transition">Community</Link>
            <Link href="/adoption" className="hover:text-[#245B45] transition">Adoption</Link>
            <Link href="/rescue" className="hover:text-[#245B45] transition">Rescue</Link>
            <Link href="/providers" className="hover:text-[#245B45] transition">Providers</Link>
            <Link href="/care-assistant" className="hover:text-[#245B45] transition">AI Care</Link>
            <Link href="/privacy" className="hover:text-[#245B45] transition">Privacy</Link>
            <Link href="/terms" className="hover:text-[#245B45] transition">Terms</Link>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2 border-t border-[#245B45]/10 pt-4 text-[11px] text-[#4E5D55] sm:flex-row sm:items-center sm:justify-between">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheckIcon size={14} className="text-[#245B45] shrink-0" />
            Aligned with Bangladesh Wildlife (Conservation and Security) Act, 2026 (Act No. 86 of 2026). Zero wildlife trade.
          </span>
          <span className="text-[#4E5D55]/80">KINNIPAW • Animal Welfare First</span>
        </div>
      </div>
    </footer>
  );
}
