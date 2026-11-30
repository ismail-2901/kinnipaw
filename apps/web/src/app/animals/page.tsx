import React from 'react';
import Link from 'next/link';
import { formatBdDate } from '@kinnipaw/utils';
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
  ActivityIcon,
  AlertTriangleIcon,
  ArrowRightIcon,
  CalendarIcon,
  CheckCircleIcon,
  LockIcon,
  LogInIcon,
  PawIcon,
  PlusIcon,
  ShieldCheckIcon,
} from '@/components/ui/icons';

interface RelatedName {
  name?: string | null;
  common_name?: string | null;
}

interface AnimalListItem {
  id: string;
  name: string;
  species?: RelatedName | RelatedName[] | null;
  breeds?: RelatedName | RelatedName[] | null;
  visibility: string;
  animal_status: string;
  date_of_birth?: string | null;
}

function getRelationName(rel?: RelatedName | RelatedName[] | null): string | undefined {
  if (!rel) return undefined;
  const item = Array.isArray(rel) ? rel[0] : rel;
  return item?.common_name ?? item?.name ?? undefined;
}

function formatStatusLabel(status: string): string {
  return status.replace(/_/g, ' ');
}

export default async function AnimalsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let animals: AnimalListItem[] = [];
  let loadError: string | null = null;

  if (user) {
    const { data, error } = await supabase
      .from('animals')
      .select(
        'id, name, visibility, animal_status, date_of_birth, species(name, common_name), breeds(name)'
      )
      .eq('owner_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      loadError =
        'Unable to load your animal profiles right now. Please refresh the page and try again.';
    } else {
      animals = (data as unknown as AnimalListItem[]) || [];
    }
  }

  const publicCount = animals.filter((a) => a.visibility === 'public').length;
  const privateCount = animals.length - publicCount;

  return (
    <GlassPageContainer className="space-y-6 sm:space-y-8">
      <GlassHero
        eyebrow={
          <GlassBadge tone="dark" icon={<PawIcon size={13} />}>
            Digital Care Passports
          </GlassBadge>
        }
        title="My Animals"
        description="Manage profiles, private health records, care reminders, and visibility settings for your companion, domestic, and rescued animals."
        actions={
          <>
            <GlassLinkButton href="/animals/new" variant="glass" size="md">
              <PlusIcon size={16} />
              <span>Add Animal</span>
            </GlassLinkButton>
            {!user && (
              <GlassLinkButton href="/sign-in" variant="warm" size="md">
                <LogInIcon size={16} />
                <span>Sign In</span>
              </GlassLinkButton>
            )}
          </>
        }
      />

      {!user && (
        <GlassAlert
          tone="warning"
          icon={<LockIcon size={18} className="text-[#8C4328]" />}
          title="Sign in to access your saved companions"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span>
              Your registered animal profiles, private health logs, and scheduled reminders are
              protected behind your guardian account.
            </span>
            <Link
              href="/sign-in"
              className="liquid-pill shrink-0 self-start sm:self-auto text-[#1B4736]"
            >
              <LogInIcon size={14} />
              <span>Sign In</span>
            </Link>
          </div>
        </GlassAlert>
      )}

      {loadError && (
        <GlassAlert
          tone="danger"
          icon={<AlertTriangleIcon size={18} className="text-red-700" />}
          title="Could not load animal profiles"
        >
          {loadError}
        </GlassAlert>
      )}

      {!loadError && animals.length > 0 && (
        <section
          aria-label="Registered animals overview"
          className="grid grid-cols-1 gap-3 sm:grid-cols-3"
        >
          <div className="liquid-glass-subtle flex items-center justify-between rounded-2xl px-4 py-3.5">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#66856C]">
                Total Registered
              </p>
              <p className="mt-0.5 text-2xl font-black tracking-tight text-[#17211D]">
                {animals.length}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#245B45]/12 text-[#245B45]">
              <PawIcon size={18} />
            </span>
          </div>

          <div className="liquid-glass-subtle flex items-center justify-between rounded-2xl px-4 py-3.5">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#66856C]">
                Public Profiles
              </p>
              <p className="mt-0.5 text-2xl font-black tracking-tight text-[#17211D]">
                {publicCount}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/12 text-emerald-800">
              <CheckCircleIcon size={18} />
            </span>
          </div>

          <div className="liquid-glass-subtle flex items-center justify-between rounded-2xl px-4 py-3.5">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#66856C]">
                Private Profiles
              </p>
              <p className="mt-0.5 text-2xl font-black tracking-tight text-[#17211D]">
                {privateCount}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#D98769]/16 text-[#8C4328]">
              <LockIcon size={18} />
            </span>
          </div>
        </section>
      )}

      {!loadError && animals.length === 0 ? (
        <GlassEmptyState
          icon={<PawIcon size={28} />}
          title="No animals registered yet"
          description="Add your companion to track health records, care reminders, and adoption or lost/found status across every species."
          action={
            <GlassLinkButton href="/animals/new" variant="primary" size="md">
              <PlusIcon size={16} />
              <span>Register Your First Animal</span>
            </GlassLinkButton>
          }
        />
      ) : !loadError ? (
        <section aria-label="Your animal profiles">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {animals.map((animal) => {
              const speciesName = getRelationName(animal.species);
              const breedName = getRelationName(animal.breeds);
              const isPublic = animal.visibility === 'public';

              return (
                <GlassCard
                  key={animal.id}
                  interactive
                  className="flex h-full flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2D6F55] to-[#1B4736] text-white shadow-md">
                          <PawIcon size={20} />
                        </span>
                        <div className="min-w-0">
                          <h2 className="truncate text-lg font-bold text-[#17211D]">
                            {animal.name}
                          </h2>
                          <p className="truncate text-xs font-medium text-[#4E5D55]">
                            {speciesName || 'Animal'}
                            {breedName ? ` • ${breedName}` : ''}
                          </p>
                        </div>
                      </div>

                      <GlassBadge
                        tone={isPublic ? 'emerald' : 'neutral'}
                        icon={isPublic ? <CheckCircleIcon size={12} /> : <LockIcon size={12} />}
                        className="shrink-0 capitalize"
                      >
                        {animal.visibility}
                      </GlassBadge>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <GlassBadge
                        tone="sage"
                        icon={<ActivityIcon size={12} />}
                        className="capitalize"
                      >
                        Status: {formatStatusLabel(animal.animal_status)}
                      </GlassBadge>

                      {animal.date_of_birth && (
                        <GlassBadge tone="neutral" icon={<CalendarIcon size={12} />}>
                          DOB: {formatBdDate(animal.date_of_birth)}
                        </GlassBadge>
                      )}
                    </div>
                  </div>

                  <div className="mt-6 flex items-center justify-between gap-3 border-t border-[#245B45]/10 pt-4">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4E5D55]">
                      <ShieldCheckIcon size={14} className="text-[#245B45] shrink-0" />
                      <span>Care Passport</span>
                    </span>
                    <GlassLinkButton href={`/animals/${animal.id}`} variant="glass" size="sm">
                      <span>View Profile</span>
                      <ArrowRightIcon size={14} />
                    </GlassLinkButton>
                  </div>
                </GlassCard>
              );
            })}
          </div>
        </section>
      ) : null}

      <GlassAlert
        tone="info"
        icon={<ShieldCheckIcon size={18} className="text-[#245B45]" />}
        title="Privacy-First Care Records"
      >
        Health logs, vaccination history, and scheduled reminders stay strictly private to the
        verified guardian — even when an animal profile is shared publicly.
      </GlassAlert>
    </GlassPageContainer>
  );
}
