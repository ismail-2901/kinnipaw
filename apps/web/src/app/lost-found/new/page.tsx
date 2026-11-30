'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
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
  SearchIcon,
  SendIcon,
} from '@/components/ui/icons';

interface SpeciesOption {
  id: string;
  common_name?: string | null;
  name?: string | null;
}

interface ApiEnvelope<T> {
  data?: T;
  error?: { code?: string; message?: string };
}

function getDhakaTodayIso(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date());
}

export default function NewLostFoundReportPage() {
  const router = useRouter();
  const [speciesList, setSpeciesList] = useState<SpeciesOption[]>([]);
  const [speciesLoading, setSpeciesLoading] = useState(true);
  const [speciesError, setSpeciesError] = useState<string | null>(null);
  const [reportType, setReportType] = useState<'lost' | 'found'>('lost');
  const [speciesId, setSpeciesId] = useState('');
  const [areaLabel, setAreaLabel] = useState('');
  const [incidentDate, setIncidentDate] = useState('');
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
        throw new Error(json?.error?.message || 'Unable to load animal species list.');
      }

      setSpeciesList(json.data);
      if (json.data.length > 0) {
        setSpeciesId((prev) => prev || json?.data?.[0]?.id || '');
      }
    } catch (err: unknown) {
      setSpeciesError(
        err instanceof Error ? err.message : 'Unable to load animal species right now.'
      );
    } finally {
      setSpeciesLoading(false);
    }
  }, []);

  useEffect(() => {
    setIncidentDate(getDhakaTodayIso());
    void loadSpecies();
  }, [loadSpecies]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setRequiresSignIn(false);

    try {
      const payload = {
        report_type: reportType,
        species_id: speciesId,
        last_seen_area_label: areaLabel.trim(),
        incident_date: incidentDate || getDhakaTodayIso(),
        description: description.trim(),
      };

      const res = await fetch('/api/v1/lost-found', {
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
        setError('Please sign in to publish a lost or found animal report.');
        return;
      }

      if (!res.ok || !json?.data?.id) {
        throw new Error(json?.error?.message || 'Failed to submit report.');
      }

      router.push(`/lost-found/${json.data.id}`);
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
        <Link href="/lost-found" className="liquid-pill text-xs">
          <ArrowLeftIcon size={14} />
          <span>Back to Lost &amp; Found</span>
        </Link>
      </div>

      <GlassHero
        eyebrow={
          <GlassBadge tone="dark" icon={<SearchIcon size={13} />}>
            Reunion Alert Submission
          </GlassBadge>
        }
        title="Report a Lost or Found Animal"
        description="Submit essential details to help community members and rescuers identify the animal."
      />

      <GlassAlert
        tone="warning"
        icon={<LockIcon size={17} className="text-[#8C4328]" />}
        title="Coarse Location Privacy Protection"
      >
        Do NOT enter exact apartment numbers or private residence addresses. Use a coarse
        neighborhood, road area, or thana label only.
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
                <span>Sign in with your KINNIPAW account to publish this report.</span>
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
              Report Type
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                aria-pressed={reportType === 'lost'}
                onClick={() => setReportType('lost')}
                className={`flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-xs sm:text-sm font-bold transition cursor-pointer ${
                  reportType === 'lost'
                    ? 'liquid-btn-warm border border-white/25'
                    : 'liquid-glass-subtle text-[#17211D] hover:bg-white/80'
                }`}
              >
                <AlertTriangleIcon size={15} />
                <span>Missing / Lost Animal</span>
              </button>
              <button
                type="button"
                aria-pressed={reportType === 'found'}
                onClick={() => setReportType('found')}
                className={`flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-xs sm:text-sm font-bold transition cursor-pointer ${
                  reportType === 'found'
                    ? 'liquid-btn-primary border border-white/20'
                    : 'liquid-glass-subtle text-[#17211D] hover:bg-white/80'
                }`}
              >
                <CheckCircleIcon size={15} />
                <span>Found / Sighted Animal</span>
              </button>
            </div>
          </fieldset>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label
                htmlFor="speciesSelect"
                className="block text-xs font-bold uppercase tracking-wider text-[#36453E] mb-1.5"
              >
                Animal Species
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
                      {s.common_name || s.name || 'Animal'}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label
                htmlFor="incidentDate"
                className="block text-xs font-bold uppercase tracking-wider text-[#36453E] mb-1.5"
              >
                Date of Incident
              </label>
              <input
                id="incidentDate"
                type="date"
                value={incidentDate}
                onChange={(e) => setIncidentDate(e.target.value)}
                required
                className="liquid-input"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="areaLabel"
              className="block text-xs font-bold uppercase tracking-wider text-[#36453E] mb-1.5"
            >
              Coarse Location / Neighborhood
            </label>
            <input
              id="areaLabel"
              type="text"
              placeholder="e.g. Dhanmondi 8A, Mirpur-2, Banani, Uttara Sector 4"
              value={areaLabel}
              onChange={(e) => setAreaLabel(e.target.value)}
              minLength={2}
              maxLength={100}
              required
              className="liquid-input"
            />
            <p className="mt-2 flex items-start gap-1.5 text-[11px] text-[#4E5D55]">
              <LockIcon size={13} className="text-[#245B45] shrink-0 mt-0.5" />
              <span>
                Privacy Protection: Do NOT enter exact apartment numbers or private residence
                addresses.
              </span>
            </p>
          </div>

          <div>
            <label
              htmlFor="desc"
              className="block text-xs font-bold uppercase tracking-wider text-[#36453E] mb-1.5"
            >
              Description &amp; Identifying Marks
            </label>
            <textarea
              id="desc"
              rows={4}
              minLength={5}
              maxLength={3000}
              placeholder="Color, collar/tags, coat or feather pattern, unique markings, demeanor (friendly/scared)..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              className="liquid-input"
            />
          </div>

          <GlassButton
            type="submit"
            variant={reportType === 'lost' ? 'warm' : 'primary'}
            size="lg"
            disabled={loading || speciesLoading || !speciesId}
            className="w-full"
          >
            <SendIcon size={16} />
            <span>{loading ? 'Submitting Report...' : 'Publish Report'}</span>
          </GlassButton>
        </form>
      </GlassCard>
    </GlassPageContainer>
  );
}
