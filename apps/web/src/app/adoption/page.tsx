import React from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import {
  GlassAlert,
  GlassBadge,
  GlassCard,
  GlassEmptyState,
  GlassHero,
  GlassLinkButton,
  GlassPageContainer,
} from '@/components/ui/liquid';
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  HeartIcon,
  MapPinIcon,
  PawIcon,
  PlusIcon,
  ShieldCheckIcon,
} from '@/components/ui/icons';

interface AdoptionPageProps {
  searchParams: Promise<{ species?: string }>;
}

interface AdoptionListing {
  id: string;
  description: string | null;
  adoption_requirements: string | null;
  fee_description: string | null;
  listing_status: string;
  created_at: string;
  lister: {
    display_name: string | null;
    city: string | null;
    area_label: string | null;
  } | null;
  animal: {
    id: string;
    name: string | null;
    sex: string | null;
    size_category: string | null;
    species: { common_name: string | null; slug?: string | null } | null;
    breed: { name: string | null } | null;
    media: Array<{ media_url: string; is_primary: boolean }> | null;
  } | null;
}

function normalizeSpeciesKey(value?: string | null): string {
  if (!value) return '';
  return value
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-');
}

export default async function AdoptionPage({ searchParams }: AdoptionPageProps) {
  const { species } = await searchParams;
  const supabase = await createClient();

  const query = supabase
    .from('adoption_listings')
    .select(`
      id,
      description,
      adoption_requirements,
      fee_description,
      listing_status,
      created_at,
      lister:profiles(display_name, city, area_label),
      animal:animals(
        id,
        name,
        sex,
        size_category,
        species:species(common_name, slug),
        breed:breeds(name),
        media:animal_media(media_url, is_primary)
      )
    `)
    .eq('listing_status', 'active')
    .order('created_at', { ascending: false })
    .limit(36);

  const { data: listings, error: listingsError } = await query;

  const normalizedFilter = normalizeSpeciesKey(species);
  let filteredListings = (listings as unknown as AdoptionListing[] | null) || [];
  if (normalizedFilter && normalizedFilter !== 'all') {
    filteredListings = filteredListings.filter((l) => {
      const commonKey = normalizeSpeciesKey(l.animal?.species?.common_name);
      const slugKey = normalizeSpeciesKey(l.animal?.species?.slug);
      return commonKey === normalizedFilter || slugKey === normalizedFilter;
    });
  }

  const speciesFilters = [
    { label: 'All Animals', value: 'all' },
    { label: 'Dogs', value: 'dog' },
    { label: 'Cats', value: 'cat' },
    { label: 'Birds', value: 'bird' },
    { label: 'Rabbits', value: 'rabbit' },
    { label: 'Small Mammals', value: 'small-mammal' },
    { label: 'Fish', value: 'fish' },
  ];

  return (
    <GlassPageContainer className="space-y-7">
      <GlassHero
        eyebrow={
          <GlassBadge tone="dark" icon={<ShieldCheckIcon size={13} />}>
            Responsible &amp; Lawful Rehoming
          </GlassBadge>
        }
        title="Find Your Forever Companion"
        description="Every animal deserves a loving, safe home. Strict anti-wildlife trade safeguards and transparent adoption screening."
        actions={
          <GlassLinkButton href="/animals" variant="glass" size="md">
            <PlusIcon size={16} />
            <span>List an Animal</span>
          </GlassLinkButton>
        }
      />

      {/* Species Filter Bar */}
      <GlassCard
        variant="subtle"
        padding="sm"
        className="flex flex-wrap items-center justify-between gap-3"
      >
        <div
          className="flex flex-wrap items-center gap-2"
          role="navigation"
          aria-label="Filter adoption listings by species"
        >
          <span className="mr-1 text-xs font-bold uppercase tracking-wider text-[#4E5D55]">
            Species:
          </span>
          {speciesFilters.map((sf) => {
            const active =
              (!normalizedFilter && sf.value === 'all') || normalizedFilter === sf.value;
            return (
              <Link
                key={sf.value}
                href={sf.value === 'all' ? '/adoption' : `/adoption?species=${sf.value}`}
                aria-current={active ? 'page' : undefined}
                className={active ? 'liquid-pill liquid-pill-active' : 'liquid-pill'}
              >
                {sf.label}
              </Link>
            );
          })}
        </div>

        <GlassBadge tone="forest" icon={<HeartIcon size={12} />}>
          {filteredListings.length} {filteredListings.length === 1 ? 'listing' : 'listings'}
        </GlassBadge>
      </GlassCard>

      {/* Listings Grid */}
      {listingsError ? (
        <GlassAlert
          tone="danger"
          icon={<AlertTriangleIcon size={18} className="text-red-700" />}
          title="Could not load adoption listings"
        >
          We encountered a temporary issue fetching active adoption listings. Please refresh the
          page and try again.
        </GlassAlert>
      ) : filteredListings.length === 0 ? (
        <GlassEmptyState
          icon={<PawIcon size={30} />}
          title="No animals currently listed"
          description="Check back soon or adjust your species filter to view available companions looking for homes."
          action={
            normalizedFilter && normalizedFilter !== 'all' ? (
              <GlassLinkButton href="/adoption" variant="glass" size="md">
                <span>View All Animals</span>
              </GlassLinkButton>
            ) : (
              <GlassLinkButton href="/animals" variant="primary" size="md">
                <PlusIcon size={16} />
                <span>List an Animal</span>
              </GlassLinkButton>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredListings.map((listing) => {
            const primaryMedia =
              listing.animal?.media?.find((m) => m.is_primary) ||
              listing.animal?.media?.[0];
            const animalName = listing.animal?.name || 'Companion';

            return (
              <GlassCard
                key={listing.id}
                interactive
                padding="none"
                className="group flex flex-col overflow-hidden"
              >
                <div className="relative h-52 w-full overflow-hidden bg-gradient-to-br from-[#E5F0EA] to-[#E8E6E0]">
                  {primaryMedia?.media_url ? (
                    <img
                      src={primaryMedia.media_url}
                      alt={animalName}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[#66856C]/55">
                      <PawIcon size={42} />
                    </div>
                  )}
                  <span className="liquid-glass-strong absolute top-3 right-3 rounded-full px-3 py-1 text-xs font-bold text-[#1B4736]">
                    {listing.animal?.species?.common_name || 'Companion'}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <div className="mb-4">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="truncate text-lg font-extrabold tracking-tight text-[#17211D]">
                        {animalName}
                      </h2>
                      <GlassBadge tone="neutral" className="shrink-0 capitalize">
                        {listing.animal?.sex || 'Unknown sex'}
                      </GlassBadge>
                    </div>

                    <p className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-[#4E5D55]">
                      <span className="font-medium">
                        {listing.animal?.breed?.name || 'Mixed Breed'}
                      </span>
                      <span aria-hidden="true">•</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPinIcon size={13} className="shrink-0 text-[#66856C]" />
                        <span>
                          {listing.lister?.area_label || listing.lister?.city || 'Bangladesh'}
                        </span>
                      </span>
                    </p>

                    {listing.description && (
                      <p className="mt-3 line-clamp-2 break-words text-sm leading-relaxed text-[#4E5D55]">
                        {listing.description}
                      </p>
                    )}
                  </div>

                  <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-[#245B45]/10 pt-4">
                    <GlassBadge tone="emerald" className="max-w-full break-words">
                      {listing.fee_description || 'Free Adoption'}
                    </GlassBadge>
                    <GlassLinkButton
                      href={`/adoption/${listing.id}`}
                      variant="primary"
                      size="sm"
                    >
                      <span>View &amp; Apply</span>
                      <ArrowRightIcon size={14} />
                    </GlassLinkButton>
                  </div>
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}
    </GlassPageContainer>
  );
}
