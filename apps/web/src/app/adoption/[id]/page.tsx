import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import {
  GlassAlert,
  GlassBadge,
  GlassCard,
  GlassLinkButton,
  GlassPageContainer,
} from '@/components/ui/liquid';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  HeartIcon,
  MapPinIcon,
  PawIcon,
  ShieldCheckIcon,
} from '@/components/ui/icons';

interface ListingDetailsPageProps {
  params: Promise<{ id: string }>;
}

interface AdoptionListingDetail {
  id: string;
  listed_by: string;
  description: string | null;
  adoption_requirements: string | null;
  fee_description: string | null;
  listing_status: string;
  created_at: string;
  lister: {
    id: string;
    display_name: string | null;
    username: string | null;
    avatar_path: string | null;
    city: string | null;
    area_label: string | null;
  } | null;
  animal: {
    id: string;
    name: string | null;
    sex: string | null;
    size_category: string | null;
    date_of_birth: string | null;
    bio: string | null;
    species: { common_name: string | null; scientific_name: string | null } | null;
    breed: { name: string | null } | null;
    media: Array<{ id: string; media_url: string; is_primary: boolean }> | null;
  } | null;
}

export default async function AdoptionListingDetailPage({ params }: ListingDetailsPageProps) {
  const { id } = await params;
  const supabase = await createClient();

  const [userRes, listingRes] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from('adoption_listings')
      .select(`
        id,
        listed_by,
        description,
        adoption_requirements,
        fee_description,
        listing_status,
        created_at,
        lister:profiles(id, display_name, username, avatar_path, city, area_label),
        animal:animals(
          id,
          name,
          sex,
          size_category,
          date_of_birth,
          bio,
          species:species(common_name, scientific_name),
          breed:breeds(name),
          media:animal_media(id, media_url, is_primary)
        )
      `)
      .eq('id', id)
      .single(),
  ]);

  if (listingRes.error || !listingRes.data) {
    notFound();
  }

  const user = userRes.data.user;
  const l = listingRes.data as unknown as AdoptionListingDetail;
  const isOwner = Boolean(user && (user.id === l.listed_by || user.id === l.lister?.id));
  const animalName = l.animal?.name || 'Companion';
  const primaryMedia =
    l.animal?.media?.find((m) => m.is_primary) || l.animal?.media?.[0];

  return (
    <GlassPageContainer className="space-y-6">
      {/* Top Navigation & Status */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/adoption" className="liquid-pill">
          <ArrowLeftIcon size={15} />
          <span>Back to Adoption Catalog</span>
        </Link>

        <GlassBadge
          tone={l.listing_status === 'active' ? 'emerald' : 'neutral'}
          className="capitalize"
        >
          {l.listing_status === 'active'
            ? 'Available for Adoption'
            : `Listing ${l.listing_status}`}
        </GlassBadge>
      </div>

      {/* Main Bento Layout */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Primary Column */}
        <div className="space-y-6 lg:col-span-8">
          <GlassCard variant="strong" padding="none" className="overflow-hidden">
            {/* Main Photo Hero */}
            <div className="relative h-72 w-full overflow-hidden bg-gradient-to-br from-[#E5F0EA] to-[#E8E6E0] sm:h-96">
              {primaryMedia?.media_url ? (
                <img
                  src={primaryMedia.media_url}
                  alt={animalName}
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-[#66856C]/50">
                  <PawIcon size={60} />
                </div>
              )}

              <div className="absolute top-4 left-4 flex flex-wrap gap-2">
                <span className="rounded-full border border-white/25 bg-[#245B45]/90 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-white backdrop-blur-md shadow-sm">
                  {l.animal?.species?.common_name || 'Companion'}
                </span>
                <span className="liquid-glass-strong rounded-full px-3.5 py-1 text-xs font-semibold capitalize text-[#17211D]">
                  {l.animal?.sex || 'Unknown sex'}
                </span>
              </div>
            </div>

            {/* Identity & Primary CTA */}
            <div className="p-6 sm:p-8">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <h1 className="break-words text-2xl font-black tracking-tight text-[#17211D] sm:text-4xl">
                    {animalName}
                  </h1>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <GlassBadge tone="sage" className="break-words">
                      {l.animal?.breed?.name || 'Mixed Breed'}
                    </GlassBadge>
                    <GlassBadge tone="neutral" className="capitalize">
                      {l.animal?.size_category || 'Medium size'}
                    </GlassBadge>
                    <GlassBadge tone="neutral" icon={<MapPinIcon size={12} />} className="break-words">
                      Located in {l.lister?.area_label || l.lister?.city || 'Bangladesh'}
                    </GlassBadge>
                  </div>
                </div>

                {l.listing_status === 'active' ? (
                  isOwner ? (
                    <GlassBadge
                      tone="forest"
                      icon={<CheckCircleIcon size={15} />}
                      className="shrink-0 self-start px-4 py-2.5 text-sm sm:self-auto"
                    >
                      You listed this companion
                    </GlassBadge>
                  ) : (
                    <GlassLinkButton
                      href={`/adoption/apply/${l.id}`}
                      variant="primary"
                      size="lg"
                      className="w-full shrink-0 sm:w-auto"
                    >
                      <HeartIcon size={17} />
                      <span>Apply to Adopt</span>
                      <ArrowRightIcon size={16} />
                    </GlassLinkButton>
                  )
                ) : (
                  <GlassBadge
                    tone="neutral"
                    className="px-4 py-2.5 text-sm capitalize"
                  >
                    Listing {l.listing_status}
                  </GlassBadge>
                )}
              </div>
            </div>
          </GlassCard>

          {/* About Animal */}
          <GlassCard padding="lg">
            <h2 className="flex items-center gap-2 text-lg font-bold text-[#17211D]">
              <PawIcon size={19} className="shrink-0 text-[#245B45]" />
              <span className="break-words">About {animalName}</span>
            </h2>
            <p className="mt-3 whitespace-pre-line break-words text-sm leading-relaxed text-[#4E5D55]">
              {l.description ||
                l.animal?.bio ||
                'No detailed biography provided for this animal.'}
            </p>
          </GlassCard>

          {/* Adoption Requirements */}
          <GlassCard padding="lg">
            <h2 className="flex items-center gap-2 text-lg font-bold text-[#17211D]">
              <CheckCircleIcon size={19} className="shrink-0 text-[#245B45]" />
              <span>Adoption Requirements &amp; Home Setup</span>
            </h2>
            <p className="mt-3 whitespace-pre-line break-words text-sm leading-relaxed text-[#4E5D55]">
              {l.adoption_requirements ||
                'The guardian asks for a responsible, secure home with adequate space and commitment to lifelong veterinary care.'}
            </p>
          </GlassCard>
        </div>

        {/* Sidebar Column */}
        <aside className="space-y-6 lg:col-span-4">
          {/* Guardian & Lister Card */}
          <GlassCard padding="md">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#66856C]">
              Lister Information &amp; Welfare Policy
            </h2>

            <div className="liquid-glass-subtle mt-4 flex items-center gap-3.5 rounded-2xl p-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#2D6F55] to-[#1B4736] text-lg font-bold text-white shadow-sm">
                {l.lister?.display_name?.[0] || 'G'}
              </div>
              <div className="min-w-0">
                <h3 className="truncate text-sm font-bold text-[#17211D]">
                  {l.lister?.display_name || 'Guardian'}
                </h3>
                <p className="truncate text-xs text-[#4E5D55]">
                  @{l.lister?.username || 'member'}
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-2 rounded-xl border border-white/80 bg-white/60 px-3.5 py-2.5">
                <span className="shrink-0 text-[#4E5D55]">Adoption Terms</span>
                <span className="break-words text-right font-bold text-[#245B45]">
                  {l.fee_description || 'Free Adoption'}
                </span>
              </div>
              <div className="flex items-start justify-between gap-2 rounded-xl border border-white/80 bg-white/60 px-3.5 py-2.5">
                <span className="shrink-0 text-[#4E5D55]">Coarse Location</span>
                <span className="break-words text-right font-semibold text-[#17211D]">
                  {l.lister?.area_label || l.lister?.city || 'Bangladesh'}
                </span>
              </div>
            </div>
          </GlassCard>

          {/* Bangladesh Animal Welfare Policy */}
          <GlassAlert
            tone="wildlife"
            icon={<ShieldCheckIcon size={18} className="text-emerald-300" />}
            title="Bangladesh Animal Welfare Policy"
          >
            KINNIPAW supports free, lawful adoption for domestic companion animals and strictly
            forbids commercial sale, breeding exploitation, or illegal trade of protected fauna
            under the Wildlife (Conservation and Security) Act, 2026 (Act No. 86 of 2026).
          </GlassAlert>
        </aside>
      </div>
    </GlassPageContainer>
  );
}
