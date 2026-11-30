import React from 'react';
import Link from 'next/link';
import {
  GlassBadge,
  GlassCard,
  GlassHero,
  GlassLinkButton,
  GlassPageContainer,
} from '@/components/ui/liquid';
import {
  ArrowLeftIcon,
  FileTextIcon,
  LockIcon,
  MapPinIcon,
  ShieldCheckIcon,
} from '@/components/ui/icons';

export default function PrivacyPolicyPage() {
  return (
    <GlassPageContainer size="medium" className="space-y-6">
      <div>
        <Link href="/" className="liquid-pill">
          <ArrowLeftIcon size={15} />
          <span>Back to KINNIPAW Home</span>
        </Link>
      </div>

      <GlassHero
        eyebrow={
          <GlassBadge tone="dark" icon={<LockIcon size={13} />}>
            Effective Date: November 8, 2026 • Version 1.0
          </GlassBadge>
        }
        title="Privacy Policy"
        description="Privacy by design for guardians, rescuers, and animals across Bangladesh — safeguarding identity, health histories, and residential location by default."
        actions={
          <GlassLinkButton href="/terms" variant="glass" size="sm">
            <FileTextIcon size={15} />
            <span>Terms of Service</span>
          </GlassLinkButton>
        }
      />

      <GlassCard variant="strong" padding="lg" className="space-y-7 text-sm leading-relaxed text-[#17211D]">
        <section className="space-y-2 border-b border-[#245B45]/10 pb-6">
          <h2 className="flex items-center gap-2 text-lg font-bold text-[#245B45]">
            <ShieldCheckIcon size={18} className="shrink-0" />
            <span>1. Privacy by Design in Animal Welfare</span>
          </h2>
          <p className="text-[#4E5D55]">
            At KINNIPAW, privacy is a fundamental human and animal welfare safeguard. We protect
            guardian identity, sensitive medical histories, and exact geographic coordinates to
            prevent theft, harassment, or retaliation.
          </p>
        </section>

        <section className="space-y-3 border-b border-[#245B45]/10 pb-6">
          <h2 className="flex items-center gap-2 text-lg font-bold text-[#245B45]">
            <MapPinIcon size={18} className="shrink-0" />
            <span>2. Location Privacy &amp; Coarse Area Labels</span>
          </h2>
          <p className="text-[#4E5D55]">
            We <strong className="text-[#17211D]">never</strong> publicly disclose your exact
            home street address or precise GPS coordinates.
          </p>
          <ul className="liquid-glass-subtle list-disc list-inside space-y-1.5 rounded-2xl p-4 text-[#4E5D55]">
            <li>
              Public lost-and-found and rescue posts display coarse area labels (e.g.,
              &quot;Gulshan-2, Dhaka&quot;) only.
            </li>
            <li>
              Coordinate points are programmatically fuzzified (~2 decimal places, ~1km
              resolution) before public display.
            </li>
            <li>Continuous background location tracking is never performed.</li>
          </ul>
        </section>

        <section className="space-y-2 border-b border-[#245B45]/10 pb-6">
          <h2 className="flex items-center gap-2 text-lg font-bold text-[#245B45]">
            <LockIcon size={18} className="shrink-0" />
            <span>3. Automatic EXIF &amp; GPS Metadata Stripping</span>
          </h2>
          <p className="text-[#4E5D55]">
            When you upload photos of animals or sighting locations, KINNIPAW automatically
            parses and removes all EXIF metadata (including embedded GPS latitude/longitude,
            camera serial numbers, and device details) on the server before storage or public
            CDN delivery.
          </p>
        </section>

        <section className="space-y-2 border-b border-[#245B45]/10 pb-6">
          <h2 className="text-lg font-bold text-[#245B45]">
            4. Health Records &amp; Confidential Inquiries
          </h2>
          <p className="text-[#4E5D55]">
            Private health records, vaccination schedules, adoption questionnaires, and direct
            messages are encrypted and strictly protected by Row-Level Security (RLS). They are
            accessible only to the guardian and authorized care partners.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-[#245B45]">
            5. User Rights &amp; Account Deletion
          </h2>
          <p className="text-[#4E5D55]">
            You have the right to request access to your personal data, rectify inaccuracies, or
            delete your account. You may initiate self-service account deletion directly in your
            profile settings or by contacting{' '}
            <span className="font-semibold text-[#245B45]">privacy@kinnipaw.org</span>.
          </p>
        </section>
      </GlassCard>
    </GlassPageContainer>
  );
}
