import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { formatBdDate } from '@kinnipaw/utils';
import { createClient } from '@/lib/supabase/server';
import {
  GlassAlert,
  GlassBadge,
  GlassCard,
  GlassHero,
  GlassLinkButton,
  GlassPageContainer,
} from '@/components/ui/liquid';
import {
  ActivityIcon,
  ArrowLeftIcon,
  BellIcon,
  CalendarIcon,
  CheckCircleIcon,
  ClockIcon,
  FileTextIcon,
  LockIcon,
  PawIcon,
  PlusIcon,
  ShieldCheckIcon,
  StethoscopeIcon,
} from '@/components/ui/icons';
import { AnimalActionsPanel } from '@/components/features/AnimalActionsPanel';

interface PageProps {
  params: Promise<{ id: string }>;
}

interface RelatedSpecies {
  name?: string | null;
  common_name?: string | null;
  slug?: string | null;
  is_domestic?: boolean | null;
}

interface RelatedBreed {
  name?: string | null;
}

interface AnimalMediaItem {
  id: string;
  media_url?: string | null;
  is_primary?: boolean | null;
  alt_text?: string | null;
}

interface AnimalRecord {
  id: string;
  owner_id: string;
  name: string;
  visibility: string;
  animal_status?: string | null;
  sex?: string | null;
  size_category?: string | null;
  color_description?: string | null;
  date_of_birth?: string | null;
  bio?: string | null;
  species?: RelatedSpecies | RelatedSpecies[] | null;
  breeds?: RelatedBreed | RelatedBreed[] | null;
  animal_media?: AnimalMediaItem[] | null;
}

interface HealthRecord {
  id: string;
  title: string;
  record_type: string;
  notes?: string | null;
  provider_name?: string | null;
  occurred_at: string;
}

interface CareReminder {
  id: string;
  title: string;
  due_date: string;
  reminder_type: string;
  is_recurring?: boolean | null;
  recurrence_interval_days?: number | null;
}

function getSpeciesMeta(rel?: RelatedSpecies | RelatedSpecies[] | null): {
  name: string;
  isDomestic: boolean;
} {
  if (!rel) return { name: 'Animal', isDomestic: false };
  const item = Array.isArray(rel) ? rel[0] : rel;
  return {
    name: item?.common_name || item?.name || 'Animal',
    isDomestic: item?.is_domestic === true,
  };
}

function getBreedName(rel?: RelatedBreed | RelatedBreed[] | null): string | undefined {
  if (!rel) return undefined;
  return Array.isArray(rel) ? (rel[0]?.name ?? undefined) : (rel.name ?? undefined);
}

function formatLabel(value: string): string {
  return value.replace(/_/g, ' ');
}

export default async function AnimalDetailPage({ params }: PageProps) {
  const { id } = await params;
  const supabase = await createClient();

  const [userRes, animalRes] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from('animals')
      .select(
        'id, owner_id, name, visibility, animal_status, sex, size_category, color_description, date_of_birth, bio, species(name, common_name, slug, is_domestic), breeds(name), animal_media(id, media_url, is_primary, alt_text)'
      )
      .eq('id', id)
      .single(),
  ]);

  if (animalRes.error || !animalRes.data) {
    notFound();
  }

  const user = userRes.data.user;
  const typedAnimal = animalRes.data as unknown as AnimalRecord;
  const isOwner = user?.id === typedAnimal.owner_id;

  if (typedAnimal.visibility === 'private' && !isOwner) {
    return (
      <GlassPageContainer size="narrow" className="py-10 sm:py-16">
        <GlassCard variant="danger" padding="lg" className="text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[20px] bg-red-500/12 text-red-700 border border-red-500/20">
            <LockIcon size={28} />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-[#17211D]">Private Profile</h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#4E5D55] leading-relaxed">
            This animal profile has been marked private by its guardian. Only the verified guardian
            can view its details and care records.
          </p>
          <div className="mt-6 flex justify-center">
            <GlassLinkButton href="/animals" variant="primary" size="md">
              <ArrowLeftIcon size={16} />
              <span>Return to Animals</span>
            </GlassLinkButton>
          </div>
        </GlassCard>
      </GlassPageContainer>
    );
  }

  // If owner, query health records & reminders in parallel
  let healthRecords: HealthRecord[] = [];
  let reminders: CareReminder[] = [];

  if (isOwner) {
    const [healthRes, remRes] = await Promise.all([
      supabase
        .from('animal_health_records')
        .select('id, title, record_type, notes, provider_name, occurred_at')
        .eq('animal_id', id)
        .order('occurred_at', { ascending: false })
        .limit(50),
      supabase
        .from('care_reminders')
        .select('id, title, due_date, reminder_type, is_recurring, recurrence_interval_days')
        .eq('animal_id', id)
        .order('due_date', { ascending: true })
        .limit(50),
    ]);

    healthRecords = (healthRes.data as unknown as HealthRecord[]) || [];
    reminders = (remRes.data as unknown as CareReminder[]) || [];
  }

  const { name: speciesName, isDomestic } = getSpeciesMeta(typedAnimal.species);
  const breedName = getBreedName(typedAnimal.breeds);
  const isPublic = typedAnimal.visibility === 'public';
  const primaryMedia =
    typedAnimal.animal_media?.find((m) => m.is_primary && m.media_url) ||
    typedAnimal.animal_media?.find((m) => m.media_url);

  const subtitleParts = [
    speciesName,
    breedName,
    typedAnimal.sex ? formatLabel(typedAnimal.sex) : undefined,
  ].filter(Boolean);

  const metadataItems = [
    { label: 'Species', value: speciesName },
    breedName ? { label: 'Breed', value: breedName } : null,
    typedAnimal.sex ? { label: 'Sex', value: formatLabel(typedAnimal.sex) } : null,
    typedAnimal.size_category
      ? { label: 'Size', value: formatLabel(typedAnimal.size_category) }
      : null,
    typedAnimal.color_description
      ? { label: 'Color & Markings', value: typedAnimal.color_description }
      : null,
    typedAnimal.animal_status
      ? { label: 'Status', value: formatLabel(typedAnimal.animal_status) }
      : null,
    typedAnimal.date_of_birth
      ? {
          label: 'Date of Birth',
          value: formatBdDate(typedAnimal.date_of_birth),
        }
      : null,
  ].filter((item): item is { label: string; value: string } => item !== null);

  return (
    <GlassPageContainer className="space-y-6 sm:space-y-8">
      <div>
        <Link href="/animals" className="liquid-pill text-xs">
          <ArrowLeftIcon size={14} />
          <span>Back to Animals</span>
        </Link>
      </div>

      <GlassHero
        eyebrow={
          <div className="flex flex-wrap items-center gap-2">
            <GlassBadge
              tone="dark"
              icon={isPublic ? <CheckCircleIcon size={13} /> : <LockIcon size={13} />}
              className="capitalize"
            >
              {typedAnimal.visibility}
            </GlassBadge>
            {isOwner && (
              <GlassBadge tone="dark" icon={<ShieldCheckIcon size={13} />}>
                Verified Guardian (Owner)
              </GlassBadge>
            )}
          </div>
        }
        title={typedAnimal.name}
        description={<span className="capitalize">{subtitleParts.join(' • ')}</span>}
        actions={
          isOwner ? (
            <GlassLinkButton href="/animals/new" variant="glass" size="sm">
              <PlusIcon size={15} />
              <span>Add Another Animal</span>
            </GlassLinkButton>
          ) : undefined
        }
      />

      {/* Profile Overview Card */}
      <GlassCard variant="strong" padding="lg" className="space-y-6">
        <div className="flex flex-col gap-6 md:flex-row md:items-start">
          <div className="shrink-0">
            {primaryMedia?.media_url ? (
              <div className="h-28 w-28 overflow-hidden rounded-[24px] border border-white/80 shadow-md sm:h-32 sm:w-32">
                <img
                  src={primaryMedia.media_url}
                  alt={primaryMedia.alt_text || `${typedAnimal.name} photo`}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              </div>
            ) : (
              <div className="flex h-24 w-24 items-center justify-center rounded-[24px] bg-gradient-to-br from-[#2D6F55] to-[#1B4736] text-white shadow-md sm:h-28 sm:w-28">
                <PawIcon size={38} />
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ActivityIcon size={17} className="text-[#245B45]" />
                <h2 className="text-base font-bold text-[#17211D]">Animal Passport Summary</h2>
              </div>
              <GlassBadge
                tone={isPublic ? 'emerald' : 'neutral'}
                icon={isPublic ? <CheckCircleIcon size={12} /> : <LockIcon size={12} />}
                className="capitalize"
              >
                {typedAnimal.visibility} Profile
              </GlassBadge>
            </div>

            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {metadataItems.map((item) => (
                <div key={item.label} className="liquid-glass-subtle rounded-2xl px-4 py-3">
                  <dt className="text-[11px] font-bold uppercase tracking-wider text-[#66856C]">
                    {item.label}
                  </dt>
                  <dd className="mt-0.5 text-sm font-semibold capitalize text-[#17211D] break-words">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        {typedAnimal.bio && (
          <div className="border-t border-[#245B45]/10 pt-5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#66856C]">
              Bio &amp; Story
            </h3>
            <p className="mt-2 whitespace-pre-line break-words text-sm sm:text-base text-[#17211D]/85 leading-relaxed">
              {typedAnimal.bio}
            </p>
          </div>
        )}
      </GlassCard>

      {/* Owner Interactive Actions Panel */}
      {isOwner && (
        <AnimalActionsPanel
          animalId={typedAnimal.id}
          animalName={typedAnimal.name}
          speciesName={speciesName}
          isDomestic={isDomestic}
        />
      )}

      {/* Private Care & Reminders Section (Only for Verified Owner) */}
      {isOwner ? (
        <section
          aria-label="Private guardian care logs and reminders"
          className="grid grid-cols-1 gap-6 lg:grid-cols-2"
        >
          {/* Health Records */}
          <GlassCard variant="default" padding="lg" className="flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#245B45]/10 pb-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#245B45]/12 text-[#245B45]">
                  <StethoscopeIcon size={19} />
                </span>
                <div>
                  <h2 className="text-base font-bold text-[#17211D]">Care &amp; Health Records</h2>
                  <p className="text-xs text-[#4E5D55]">
                    {healthRecords.length}{' '}
                    {healthRecords.length === 1 ? 'record logged' : 'records logged'}
                  </p>
                </div>
              </div>
              <GlassBadge tone="forest" icon={<LockIcon size={11} />}>
                Private
              </GlassBadge>
            </div>

            <div className="mt-4 flex-1 space-y-3">
              {healthRecords.length === 0 ? (
                <div className="liquid-glass-subtle flex flex-col items-center justify-center rounded-2xl px-4 py-8 text-center">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E5F0EA] text-[#245B45]">
                    <FileTextIcon size={20} />
                  </span>
                  <p className="mt-3 text-sm font-semibold text-[#17211D]">
                    No health records recorded yet.
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-[#4E5D55]">
                    Vaccinations, veterinary checkups, and medical notes are stored privately here.
                  </p>
                </div>
              ) : (
                healthRecords.map((record) => (
                  <article
                    key={record.id}
                    className="liquid-glass-subtle rounded-2xl p-4 transition hover:border-[#245B45]/25"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className="break-words text-sm font-bold text-[#17211D]">
                        {record.title}
                      </h3>
                      <GlassBadge tone="sage" className="uppercase tracking-wide text-[10px]">
                        {formatLabel(record.record_type)}
                      </GlassBadge>
                    </div>
                    {record.provider_name && (
                      <p className="mt-1 break-words text-xs font-medium text-[#245B45]">
                        Provider: {record.provider_name}
                      </p>
                    )}
                    {record.notes && (
                      <p className="mt-2 break-words text-xs sm:text-sm text-[#4E5D55] leading-relaxed">
                        {record.notes}
                      </p>
                    )}
                    <p className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#4E5D55]">
                      <CalendarIcon size={13} className="text-[#66856C]" />
                      <span>Date: {formatBdDate(record.occurred_at)}</span>
                    </p>
                  </article>
                ))
              )}
            </div>
          </GlassCard>

          {/* Care Reminders */}
          <GlassCard variant="default" padding="lg" className="flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#245B45]/10 pb-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#D98769]/18 text-[#8C4328]">
                  <BellIcon size={19} />
                </span>
                <div>
                  <h2 className="text-base font-bold text-[#17211D]">Scheduled Reminders</h2>
                  <p className="text-xs text-[#4E5D55]">
                    {reminders.length}{' '}
                    {reminders.length === 1 ? 'reminder scheduled' : 'reminders scheduled'}
                  </p>
                </div>
              </div>
              <GlassBadge tone="terracotta" icon={<LockIcon size={11} />}>
                Private
              </GlassBadge>
            </div>

            <div className="mt-4 flex-1 space-y-3">
              {reminders.length === 0 ? (
                <div className="liquid-glass-subtle flex flex-col items-center justify-center rounded-2xl px-4 py-8 text-center">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#D98769]/16 text-[#8C4328]">
                    <ClockIcon size={20} />
                  </span>
                  <p className="mt-3 text-sm font-semibold text-[#17211D]">
                    No reminders scheduled.
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-[#4E5D55]">
                    Upcoming vaccinations, deworming, and routine checkup reminders will appear
                    here.
                  </p>
                </div>
              ) : (
                reminders.map((reminder) => (
                  <article
                    key={reminder.id}
                    className="liquid-glass-subtle flex flex-col gap-2.5 rounded-2xl p-4 transition hover:border-[#245B45]/25 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <h3 className="break-words text-sm font-bold text-[#17211D]">
                        {reminder.title}
                      </h3>
                      <p className="mt-1 inline-flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#4E5D55]">
                        <CalendarIcon size={13} className="shrink-0 text-[#66856C]" />
                        <span>Due: {formatBdDate(reminder.due_date)}</span>
                        {reminder.is_recurring && reminder.recurrence_interval_days && (
                          <span className="text-[#66856C]">
                            • Repeats every {reminder.recurrence_interval_days}d
                          </span>
                        )}
                      </p>
                    </div>
                    <GlassBadge tone="forest" className="self-start sm:self-center capitalize">
                      {formatLabel(reminder.reminder_type)}
                    </GlassBadge>
                  </article>
                ))
              )}
            </div>
          </GlassCard>
        </section>
      ) : (
        <GlassAlert
          tone="info"
          icon={<LockIcon size={18} className="text-[#245B45]" />}
          title="Guardian Care Logs Protected"
        >
          Private veterinary health records and care reminders are only visible to the verified
          guardian of {typedAnimal.name}.
        </GlassAlert>
      )}
    </GlassPageContainer>
  );
}
