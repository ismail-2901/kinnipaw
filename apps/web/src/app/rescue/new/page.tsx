'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { OFFICIAL_WILDLIFE_EMERGENCY_CONFIG } from '@kinnipaw/config';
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
  LockIcon,
  LogInIcon,
  ShieldCheckIcon,
  SirenIcon,
  StethoscopeIcon,
} from '@/components/ui/icons';

interface SpeciesOption {
  id: string;
  common_name?: string | null;
  name?: string | null;
  is_domestic: boolean;
}

interface ApiEnvelope<T> {
  data?: T;
  error?: { code?: string; message?: string };
}

export default function NewRescueCasePage() {
  const router = useRouter();
  const [speciesList, setSpeciesList] = useState<SpeciesOption[]>([]);
  const [speciesLoading, setSpeciesLoading] = useState(true);
  const [speciesError, setSpeciesError] = useState<string | null>(null);
  const [speciesId, setSpeciesId] = useState('');
  const [urgency, setUrgency] = useState<'low' | 'medium' | 'high' | 'critical'>('high');
  const [locationAreaLabel, setLocationAreaLabel] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requiresSignIn, setRequiresSignIn] = useState(false);

  const loadSpecies = useCallback(async () => {
    setSpeciesLoading(true);
    setSpeciesError(null);
    try {
      const res = await fetch('/api/v1/taxonomy/species');
      let json: ApiEnvelope<SpeciesOption[]> | null = null;
      try {
        json = (await res.json()) as ApiEnvelope<SpeciesOption[]>;
      } catch {
        json = null;
      }

      if (!res.ok || !Array.isArray(json?.data)) {
        throw new Error(json?.error?.message || 'Unable to load species list.');
      }

      setSpeciesList(json.data);
      if (json.data.length > 0) {
        setSpeciesId((prev) => prev || json?.data?.[0]?.id || '');
      }
    } catch (err: unknown) {
      setSpeciesError(
        err instanceof Error ? err.message : 'Failed to load animal species taxonomy.'
      );
    } finally {
      setSpeciesLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSpecies();
  }, [loadSpecies]);

  const selectedSpecies = speciesList.find((s) => s.id === speciesId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setRequiresSignIn(false);

    try {
      const payload = {
        species_id: speciesId,
        urgency,
        location_area_label: locationAreaLabel.trim(),
        description: description.trim(),
      };

      const res = await fetch('/api/v1/rescue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      let json: ApiEnvelope<{ id: string }> | null = null;
      try {
        json = (await res.json()) as ApiEnvelope<{ id: string }>;
      } catch {
        json = null;
      }

      if (res.status === 401) {
        setRequiresSignIn(true);
        setError('Please sign in to dispatch an animal rescue alert.');
        return;
      }

      if (!res.ok || !json?.data?.id) {
        throw new Error(json?.error?.message || 'Failed to submit rescue case.');
      }

      router.push(`/rescue/${json.data.id}`);
      router.refresh();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Submission failed';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <GlassPageContainer size="medium" className="space-y-6">
      <div>
        <Link href="/rescue" className="liquid-pill text-xs">
          <ArrowLeftIcon size={14} />
          <span>Back to Rescue Dashboard</span>
        </Link>
      </div>

      <GlassHero
        tone="emergency"
        eyebrow={
          <GlassBadge tone="dark" icon={<SirenIcon size={13} className="text-red-300" />}>
            Urgent Rescue Dispatch
          </GlassBadge>
        }
        title="Report Animal Rescue Emergency"
        description="Alert nearby volunteers, animal welfare groups, and rescuers to provide urgent aid."
      />

      {/* Emergency Medical Disclaimer (AGENTS.md §17) */}
      <GlassAlert
        tone="danger"
        icon={<StethoscopeIcon size={18} className="text-[#DC2626]" />}
        title="Critical Veterinary Notice"
      >
        KINNIPAW does not provide automated veterinary diagnosis or medication prescriptions. For
        immediate life-threatening injuries, contact a licensed veterinarian or emergency animal
        clinic immediately.
      </GlassAlert>

      <GlassCard variant="strong" padding="lg">
        <form onSubmit={handleSubmit} className="space-y-6">
          {requiresSignIn && (
            <GlassAlert
              tone="warning"
              icon={<LogInIcon size={17} className="text-[#8C4328]" />}
              title="Sign in required"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span>Sign in to your KINNIPAW account to submit a rescue dispatch.</span>
                <GlassLinkButton href="/sign-in" variant="primary" size="sm">
                  <LogInIcon size={14} />
                  <span>Sign In</span>
                </GlassLinkButton>
              </div>
            </GlassAlert>
          )}

          {error && !requiresSignIn && (
            <GlassAlert tone="danger" icon={<AlertTriangleIcon size={16} />}>
              {error}
            </GlassAlert>
          )}

          {speciesError && (
            <GlassAlert tone="danger" icon={<AlertTriangleIcon size={16} />}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>{speciesError}</span>
                <GlassButton type="button" variant="glass" size="sm" onClick={loadSpecies}>
                  Retry
                </GlassButton>
              </div>
            </GlassAlert>
          )}

          <fieldset>
            <legend className="block text-xs font-bold uppercase tracking-wider text-[#36453E] mb-2">
              Urgency Level
            </legend>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {(['low', 'medium', 'high', 'critical'] as const).map((level) => {
                const isSelected = urgency === level;
                const buttonClass = isSelected
                  ? level === 'critical'
                    ? 'liquid-pill liquid-pill-danger justify-center py-2.5 capitalize cursor-pointer'
                    : level === 'high'
                    ? 'liquid-btn liquid-btn-warm justify-center px-4 py-2.5 text-[13px] capitalize'
                    : 'liquid-pill liquid-pill-active justify-center py-2.5 capitalize cursor-pointer'
                  : 'liquid-pill justify-center py-2.5 capitalize cursor-pointer';

                return (
                  <button
                    key={level}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setUrgency(level)}
                    className={buttonClass}
                  >
                    {level}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div>
            <label
              htmlFor="speciesSelect"
              className="block text-xs font-bold uppercase tracking-wider text-[#36453E] mb-1.5"
            >
              Species Involved
            </label>
            <select
              id="speciesSelect"
              value={speciesId}
              onChange={(e) => setSpeciesId(e.target.value)}
              disabled={speciesLoading || speciesList.length === 0}
              required
              className="liquid-input"
            >
              {speciesLoading ? (
                <option value="">Loading species...</option>
              ) : speciesList.length === 0 ? (
                <option value="">No species available</option>
              ) : (
                speciesList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.common_name || s.name || 'Animal'}{' '}
                    {!s.is_domestic ? '(Wildlife / Protected)' : ''}
                  </option>
                ))
              )}
            </select>

            {selectedSpecies && !selectedSpecies.is_domestic && (
              <GlassAlert
                tone="wildlife"
                icon={<ShieldCheckIcon size={18} className="text-emerald-300" />}
                title="Protected Wildlife Rescue Protocol"
                className="mt-3"
              >
                Under the Wildlife (Conservation and Security) Act, 2026 (Act No. 86 of 2026), wild
                or endangered fauna must also be reported directly to the{' '}
                {OFFICIAL_WILDLIFE_EMERGENCY_CONFIG.authority} /{' '}
                {OFFICIAL_WILDLIFE_EMERGENCY_CONFIG.department} (Hotlines:{' '}
                <strong className="text-white">
                  {OFFICIAL_WILDLIFE_EMERGENCY_CONFIG.hotlines[0]}
                </strong>{' '}
                /{' '}
                <strong className="text-white">
                  {OFFICIAL_WILDLIFE_EMERGENCY_CONFIG.hotlines[1]}
                </strong>
                , Helpline:{' '}
                <strong className="text-white">
                  {OFFICIAL_WILDLIFE_EMERGENCY_CONFIG.nationalHelpline}
                </strong>
                ).
              </GlassAlert>
            )}
          </div>

          <div>
            <label
              htmlFor="locationArea"
              className="block text-xs font-bold uppercase tracking-wider text-[#36453E] mb-1.5"
            >
              Incident Location / Area
            </label>
            <input
              id="locationArea"
              type="text"
              minLength={2}
              maxLength={100}
              placeholder="e.g. Dhanmondi Lake side, Mirpur 12 Bus Stand, Gulshan-1 Circle"
              value={locationAreaLabel}
              onChange={(e) => setLocationAreaLabel(e.target.value)}
              required
              className="liquid-input"
            />
            <p className="mt-2 flex items-start gap-1.5 text-[11px] text-[#4E5D55]">
              <LockIcon size={13} className="text-[#245B45] shrink-0 mt-0.5" />
              <span>
                Privacy Protection: Share a coarse landmark, road area, or neighborhood — never
                exact private residence addresses.
              </span>
            </p>
          </div>

          <div>
            <label
              htmlFor="description"
              className="block text-xs font-bold uppercase tracking-wider text-[#36453E] mb-1.5"
            >
              Observed Condition &amp; Rescue Details
            </label>
            <textarea
              id="description"
              rows={4}
              minLength={5}
              maxLength={3000}
              placeholder="Describe apparent injuries (e.g. fractured leg, bleeding, severe dehydration), physical condition, and surrounding hazards..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              className="liquid-input"
            />
          </div>

          <GlassButton
            type="submit"
            variant="danger"
            size="lg"
            disabled={loading || speciesLoading || !speciesId}
            className="w-full"
          >
            <SirenIcon size={17} />
            <span>{loading ? 'Dispatching Rescue Alert...' : 'Dispatch Rescue Alert'}</span>
          </GlassButton>
        </form>
      </GlassCard>
    </GlassPageContainer>
  );
}
