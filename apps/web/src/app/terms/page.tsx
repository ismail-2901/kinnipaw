import React from 'react';
import Link from 'next/link';
import {
  GlassAlert,
  GlassBadge,
  GlassCard,
  GlassHero,
  GlassLinkButton,
  GlassPageContainer,
} from '@/components/ui/liquid';
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  FileTextIcon,
  LockIcon,
  ShieldCheckIcon,
} from '@/components/ui/icons';

export default function TermsOfServicePage() {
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
          <GlassBadge tone="dark" icon={<FileTextIcon size={13} />}>
            Effective Date: November 8, 2026 • Version 1.0
          </GlassBadge>
        }
        title="Terms of Service"
        description="Governing standards for animal welfare, Bangladesh wildlife protection compliance, lawful companion adoption, and safe community conduct."
        actions={
          <GlassLinkButton href="/privacy" variant="glass" size="sm">
            <LockIcon size={15} />
            <span>Privacy Policy</span>
          </GlassLinkButton>
        }
      />

      <GlassCard variant="strong" padding="lg" className="space-y-7 text-sm leading-relaxed text-[#17211D]">
        <section className="space-y-2 border-b border-[#245B45]/10 pb-6">
          <h2 className="text-lg font-bold text-[#245B45]">1. Our Ecosystem Mission</h2>
          <p className="text-[#4E5D55]">
            KINNIPAW is an animal-welfare community, responsible care, lawful adoption,
            lost-and-found reunion, and rescue coordination platform operating in Bangladesh. By
            accessing or using KINNIPAW (web or mobile), you agree to be bound by these Terms of
            Service.
          </p>
        </section>

        <section className="space-y-3 border-b border-[#245B45]/10 pb-6">
          <h2 className="flex items-center gap-2 text-lg font-bold text-[#245B45]">
            <ShieldCheckIcon size={18} className="shrink-0" />
            <span>2. Compliance with Bangladesh Wildlife Protection Laws</span>
          </h2>
          <p className="text-[#4E5D55]">
            Users must strictly comply with the{' '}
            <strong className="text-[#17211D]">
              Wildlife (Conservation and Security) Act, 2026 (Act No. 86 of 2026)
            </strong>
            , the Cruelty to Animals Act, and all applicable animal welfare legislation.
            KINNIPAW strictly prohibits:
          </p>
          <ul className="liquid-glass-subtle list-disc list-inside space-y-1.5 rounded-2xl p-4 text-[#4E5D55]">
            <li>
              Listing, transferring, selling, or buying protected wild animals, endangered
              species, or CITES-listed fauna.
            </li>
            <li>
              Unauthorized commercial animal trade or unlicensed mass breeding facilities.
            </li>
            <li>
              Content depicting, encouraging, or facilitating animal cruelty, neglect, or animal
              fighting.
            </li>
            <li>
              Adoption transfers of uncertain or non-domestic species; all non-domestic fauna
              remain restricted by default pending statutory review.
            </li>
          </ul>
          <GlassAlert
            tone="danger"
            icon={<AlertTriangleIcon size={18} className="text-red-600" />}
            title="Wildlife Emergency & Statutory Reporting"
          >
            Any sighting or distress of wild fauna must be reported directly to the Bangladesh
            Forest Department / Wildlife Crime Control Unit (Hotlines: 01999000095 /
            01711159035, National Helpline: 333-4, Source: bforest.gov.bd, verified November
            2026). KINNIPAW is an independent platform and does not claim an official
            partnership with statutory authorities.
          </GlassAlert>
        </section>

        <section className="space-y-2 border-b border-[#245B45]/10 pb-6">
          <h2 className="text-lg font-bold text-[#245B45]">
            3. Non-Diagnostic AI Assistant Disclaimer
          </h2>
          <div className="liquid-glass-warm rounded-2xl p-4 text-[#4E5D55]">
            The KINNIPAW Care Assistant is an educational and wellness companion only. It{' '}
            <strong className="text-[#17211D]">never</strong> provides medical diagnoses,
            prescribes pharmaceuticals, or calculates drug dosages. AI guidance does not replace
            qualified veterinary examination. In a medical crisis, users must immediately
            contact a licensed veterinary clinic.
          </div>
        </section>

        <section className="space-y-2 border-b border-[#245B45]/10 pb-6">
          <h2 className="text-lg font-bold text-[#245B45]">
            4. Lawful Adoption &amp; Rehoming Standards
          </h2>
          <p className="text-[#4E5D55]">
            Adoption listings are limited to domestic companion animals. Rescuers and shelters
            agree to conduct honest disclosures regarding animal health and temperament.
            Commercial transaction fees disguised as adoption are strictly banned.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-[#245B45]">
            5. Community Moderation &amp; Account Termination
          </h2>
          <p className="text-[#4E5D55]">
            We reserve the right to review content, suspend accounts, and cooperate with law
            enforcement in instances of animal abuse, harassment, fraud, or violations of
            Bangladeshi law.
          </p>
        </section>
      </GlassCard>
    </GlassPageContainer>
  );
}
