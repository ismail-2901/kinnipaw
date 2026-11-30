'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  GlassAlert,
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassHero,
  GlassLinkButton,
  GlassPageContainer,
} from '@/components/ui/liquid';
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  CheckCircleIcon,
  LockIcon,
  LogInIcon,
  PawIcon,
  ShieldCheckIcon,
  UsersIcon,
} from '@/components/ui/icons';
import { SpeciesSelect, type SpeciesOption } from '@/components/features/SpeciesSelect';

type AnimalSex = 'male' | 'female' | 'unknown';
type SizeCategory = 'tiny' | 'small' | 'medium' | 'large' | 'extra_large';
type ProfileVisibility = 'public' | 'private';

export default function NewAnimalPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [speciesId, setSpeciesId] = useState('');
  const [selectedSpecies, setSelectedSpecies] = useState<SpeciesOption | undefined>(undefined);
  const [sex, setSex] = useState<AnimalSex>('unknown');
  const [sizeCategory, setSizeCategory] = useState<SizeCategory>('medium');
  const [colorDescription, setColorDescription] = useState('');
  const [bio, setBio] = useState('');
  const [visibility, setVisibility] = useState<ProfileVisibility>('public');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [requiresAuth, setRequiresAuth] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!speciesId) {
      setErrorMsg('Please select a species before saving this animal profile.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setRequiresAuth(false);

    try {
      const res = await fetch('/api/v1/animals', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name,
          species_id: speciesId,
          sex,
          size_category: sizeCategory,
          color_description: colorDescription || undefined,
          bio: bio || undefined,
          visibility,
        }),
      });

      let json: { error?: { message?: string } | null; data?: unknown } | null = null;
      try {
        json = (await res.json()) as { error?: { message?: string } | null; data?: unknown };
      } catch {
        json = null;
      }

      if (!res.ok || json?.error) {
        if (res.status === 401) {
          setRequiresAuth(true);
          setErrorMsg('Please sign in to register an animal profile.');
        } else {
          setErrorMsg(
            json?.error?.message || `Failed to register animal profile (HTTP ${res.status})`
          );
        }
        setLoading(false);
      } else {
        router.push('/animals');
        router.refresh();
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Network error occurred');
      setLoading(false);
    }
  };

  const isNonDomestic = selectedSpecies?.is_domestic === false;

  return (
    <GlassPageContainer size="narrow" className="space-y-6">
      <div>
        <Link href="/animals" className="liquid-pill text-xs">
          <ArrowLeftIcon size={14} />
          <span>Back to My Animals</span>
        </Link>
      </div>

      <GlassHero
        eyebrow={
          <GlassBadge tone="dark" icon={<PawIcon size={13} />}>
            New Care Passport
          </GlassBadge>
        }
        title="Register New Animal"
        description="Add a companion, domestic animal, or rescued animal profile to track care history, reminders, and privacy."
      />

      <GlassCard variant="strong" padding="lg">
        {errorMsg && (
          <GlassAlert
            tone={requiresAuth ? 'warning' : 'danger'}
            icon={
              requiresAuth ? (
                <LockIcon size={18} className="text-[#8C4328]" />
              ) : (
                <AlertTriangleIcon size={18} className="text-red-700" />
              )
            }
            title={requiresAuth ? 'Sign in required' : 'Could not register animal'}
            className="mb-6"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <span>{errorMsg}</span>
              {requiresAuth && (
                <GlassLinkButton
                  href="/sign-in"
                  variant="primary"
                  size="sm"
                  className="shrink-0 self-start sm:self-auto"
                >
                  <LogInIcon size={14} />
                  <span>Sign In</span>
                </GlassLinkButton>
              )}
            </div>
          </GlassAlert>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-[#245B45]/10 pb-2.5">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#245B45]">
                Core Identity
              </h2>
              <span className="text-xs text-[#4E5D55]">Required fields marked *</span>
            </div>

            <div>
              <label
                htmlFor="animal-name"
                className="mb-1.5 block text-sm font-semibold text-[#17211D]"
              >
                Animal Name *
              </label>
              <input
                id="animal-name"
                type="text"
                required
                maxLength={60}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="liquid-input"
                placeholder="e.g. Bagha, Mini, Tommy"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="animal-species"
                  className="mb-1.5 block text-sm font-semibold text-[#17211D]"
                >
                  Species *
                </label>
                <SpeciesSelect
                  id="animal-species"
                  value={speciesId}
                  onChange={setSpeciesId}
                  onSelectSpecies={setSelectedSpecies}
                  required
                  autoSelectFirst
                  defaultSlug="dog"
                />
              </div>

              <div>
                <label
                  htmlFor="animal-sex"
                  className="mb-1.5 block text-sm font-semibold text-[#17211D]"
                >
                  Sex
                </label>
                <select
                  id="animal-sex"
                  value={sex}
                  onChange={(e) => setSex(e.target.value as AnimalSex)}
                  className="liquid-input"
                >
                  <option value="unknown">Unknown / Not Specified</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
              </div>
            </div>

            {isNonDomestic && (
              <GlassAlert
                tone="wildlife"
                icon={<ShieldCheckIcon size={18} className="text-emerald-300" />}
                title="Wildlife Act 2026 Protection Notice"
              >
                <p>
                  <strong>{selectedSpecies.common_name || selectedSpecies.name}</strong> is
                  classified as a non-domestic / protected species under the Bangladesh Wildlife
                  (Conservation and Security) Act, 2026 (Act No. 86 of 2026). Profiles may be kept
                  strictly for lawful care or rehabilitation tracking — adoption listing, sale, or
                  transfer is prohibited.
                </p>
                {selectedSpecies.jurisdiction_notes && (
                  <p className="mt-1.5 text-emerald-100/85">
                    {selectedSpecies.jurisdiction_notes}
                  </p>
                )}
              </GlassAlert>
            )}
          </div>

          <div className="space-y-4">
            <div className="border-b border-[#245B45]/10 pb-2.5">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#245B45]">
                Traits &amp; Story
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="animal-size"
                  className="mb-1.5 block text-sm font-semibold text-[#17211D]"
                >
                  Size Category
                </label>
                <select
                  id="animal-size"
                  value={sizeCategory}
                  onChange={(e) => setSizeCategory(e.target.value as SizeCategory)}
                  className="liquid-input"
                >
                  <option value="tiny">Tiny (under 2 kg)</option>
                  <option value="small">Small (2 - 10 kg)</option>
                  <option value="medium">Medium (10 - 25 kg)</option>
                  <option value="large">Large (25 - 45 kg)</option>
                  <option value="extra_large">Extra Large (45+ kg)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="animal-color"
                  className="mb-1.5 block text-sm font-semibold text-[#17211D]"
                >
                  Color / Markings
                </label>
                <input
                  id="animal-color"
                  type="text"
                  maxLength={100}
                  value={colorDescription}
                  onChange={(e) => setColorDescription(e.target.value)}
                  className="liquid-input"
                  placeholder="e.g. Golden brown, white chest"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="animal-bio"
                  className="block text-sm font-semibold text-[#17211D]"
                >
                  Bio &amp; Story
                </label>
                <span className="text-[11px] font-medium text-[#4E5D55]">
                  {bio.length}/1000
                </span>
              </div>
              <textarea
                id="animal-bio"
                rows={4}
                maxLength={1000}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="liquid-input resize-y"
                placeholder="Tell us about your animal's background, rescue story, or quirks..."
              />
            </div>
          </div>

          <fieldset className="space-y-3">
            <legend className="w-full border-b border-[#245B45]/10 pb-2.5 text-sm font-bold uppercase tracking-wider text-[#245B45]">
              Privacy &amp; Visibility
            </legend>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label
                htmlFor="visibility-public"
                className={`flex cursor-pointer items-start gap-3 rounded-2xl p-4 transition-all focus-within:ring-2 focus-within:ring-[#245B45] focus-within:ring-offset-1 ${
                  visibility === 'public'
                    ? 'liquid-glass border-[#245B45]/40 bg-[#245B45]/[0.07]'
                    : 'liquid-glass-subtle hover:border-[#245B45]/25'
                }`}
              >
                <input
                  id="visibility-public"
                  type="radio"
                  name="visibility"
                  value="public"
                  checked={visibility === 'public'}
                  onChange={() => setVisibility('public')}
                  className="mt-1 h-4 w-4 shrink-0 accent-[#245B45]"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-sm font-bold text-[#17211D]">
                    <UsersIcon size={15} className="text-[#245B45] shrink-0" />
                    <span>Public</span>
                    {visibility === 'public' && (
                      <CheckCircleIcon size={14} className="ml-auto text-[#245B45] shrink-0" />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#4E5D55] leading-relaxed">
                    Profile is visible in the animal community and shareable. Private health logs
                    remain protected.
                  </p>
                </div>
              </label>

              <label
                htmlFor="visibility-private"
                className={`flex cursor-pointer items-start gap-3 rounded-2xl p-4 transition-all focus-within:ring-2 focus-within:ring-[#245B45] focus-within:ring-offset-1 ${
                  visibility === 'private'
                    ? 'liquid-glass border-[#245B45]/40 bg-[#245B45]/[0.07]'
                    : 'liquid-glass-subtle hover:border-[#245B45]/25'
                }`}
              >
                <input
                  id="visibility-private"
                  type="radio"
                  name="visibility"
                  value="private"
                  checked={visibility === 'private'}
                  onChange={() => setVisibility('private')}
                  className="mt-1 h-4 w-4 shrink-0 accent-[#245B45]"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-sm font-bold text-[#17211D]">
                    <LockIcon size={15} className="text-[#8C4328] shrink-0" />
                    <span>Private</span>
                    {visibility === 'private' && (
                      <CheckCircleIcon size={14} className="ml-auto text-[#245B45] shrink-0" />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#4E5D55] leading-relaxed">
                    Strictly visible only to you as the verified guardian.
                  </p>
                </div>
              </label>
            </div>
          </fieldset>

          <GlassAlert
            tone="info"
            icon={<ShieldCheckIcon size={17} className="text-[#245B45]" />}
          >
            KINNIPAW supports lawful companion, domestic, and rescued animals in alignment with the
            Bangladesh Wildlife (Conservation and Security) Act, 2026. Protected wildlife commerce
            is strictly prohibited.
          </GlassAlert>

          <div className="flex flex-col-reverse gap-3 border-t border-[#245B45]/10 pt-5 sm:flex-row sm:items-center sm:justify-end">
            <GlassLinkButton
              href="/animals"
              variant="glass"
              size="md"
              className="w-full sm:w-auto"
            >
              Cancel
            </GlassLinkButton>
            <GlassButton
              type="submit"
              variant="primary"
              size="md"
              disabled={loading || !speciesId}
              className="w-full sm:w-auto"
            >
              <PawIcon size={16} />
              <span>{loading ? 'Registering...' : 'Save Animal Profile'}</span>
            </GlassButton>
          </div>
        </form>
      </GlassCard>
    </GlassPageContainer>
  );
}
