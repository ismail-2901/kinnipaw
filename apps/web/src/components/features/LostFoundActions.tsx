'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  GlassAlert,
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassLinkButton,
} from '@/components/ui/liquid';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  CompassIcon,
  LockIcon,
  LogInIcon,
  SendIcon,
  XIcon,
} from '@/components/ui/icons';

interface ApiEnvelope {
  data?: unknown;
  error?: { code?: string; message?: string };
}

function getDhakaTodayIso(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date());
}

interface LostFoundActionsProps {
  postId: string;
  postStatus: string;
  isReporter: boolean;
  isAuthenticated: boolean;
}

export function LostFoundActions({
  postId,
  postStatus,
  isReporter,
  isAuthenticated,
}: LostFoundActionsProps) {
  const router = useRouter();

  // Resolve report state
  const [resolving, setResolving] = useState(false);
  const [resolved, setResolved] = useState(postStatus === 'resolved');
  const [resolveError, setResolveError] = useState<string | null>(null);

  // Sighting form state
  const [showSightingForm, setShowSightingForm] = useState(false);
  const [areaLabel, setAreaLabel] = useState('');
  const [sightingDate, setSightingDate] = useState('');
  const [notes, setNotes] = useState('');
  const [submittingSighting, setSubmittingSighting] = useState(false);
  const [sightingError, setSightingError] = useState<string | null>(null);
  const [sightingSuccess, setSightingSuccess] = useState<string | null>(null);

  useEffect(() => {
    setSightingDate(getDhakaTodayIso());
  }, []);

  const handleMarkResolved = async () => {
    if (resolving || resolved) return;
    setResolving(true);
    setResolveError(null);

    try {
      const res = await fetch(`/api/v1/lost-found/${encodeURIComponent(postId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'resolved' }),
      });

      let json: ApiEnvelope | null = null;
      try {
        json = (await res.json()) as ApiEnvelope;
      } catch {
        json = null;
      }

      if (!res.ok) {
        throw new Error(json?.error?.message || 'Unable to update report status.');
      }

      setResolved(true);
      router.refresh();
    } catch (err: unknown) {
      setResolveError(err instanceof Error ? err.message : 'Unable to mark report as resolved.');
    } finally {
      setResolving(false);
    }
  };

  const handleSightingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedArea = areaLabel.trim();
    if (trimmedArea.length < 2) {
      setSightingError('Please enter a coarse neighborhood or area label (at least 2 characters).');
      return;
    }

    setSubmittingSighting(true);
    setSightingError(null);
    setSightingSuccess(null);

    try {
      const res = await fetch(`/api/v1/lost-found/${encodeURIComponent(postId)}/sightings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sighting_area_label: trimmedArea,
          sighting_date: sightingDate || getDhakaTodayIso(),
          notes: notes.trim() || undefined,
        }),
      });

      let json: ApiEnvelope | null = null;
      try {
        json = (await res.json()) as ApiEnvelope;
      } catch {
        json = null;
      }

      if (res.status === 401) {
        setSightingError('Please sign in to submit a sighting report.');
        return;
      }

      if (!res.ok) {
        throw new Error(json?.error?.message || 'Failed to submit sighting.');
      }

      setAreaLabel('');
      setNotes('');
      setSightingSuccess('Sighting recorded and shared with the reporter.');
      setShowSightingForm(false);
      router.refresh();
    } catch (err: unknown) {
      setSightingError(err instanceof Error ? err.message : 'Unable to report sighting right now.');
    } finally {
      setSubmittingSighting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Reporter Controls */}
      {isReporter && (
        <GlassCard variant="subtle" padding="md" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wider text-[#245B45]">
                Reporter Controls
              </p>
              <p className="mt-0.5 text-xs text-[#4E5D55]">
                {resolved
                  ? 'This report is marked as reunited / resolved.'
                  : 'Has this animal been safely reunited or resolved?'}
              </p>
            </div>

            {resolved ? (
              <GlassBadge tone="emerald" icon={<CheckCircleIcon size={13} />}>
                Reunited / Resolved
              </GlassBadge>
            ) : (
              <GlassButton
                type="button"
                variant="primary"
                size="sm"
                disabled={resolving}
                onClick={handleMarkResolved}
              >
                <CheckCircleIcon size={14} />
                <span>{resolving ? 'Updating...' : 'Mark as Reunited / Resolved'}</span>
              </GlassButton>
            )}
          </div>

          {resolveError && (
            <GlassAlert tone="danger" icon={<AlertTriangleIcon size={15} />}>
              {resolveError}
            </GlassAlert>
          )}
        </GlassCard>
      )}

      {/* Report Sighting Action / Form */}
      {!resolved && postStatus === 'active' && (
        <GlassCard variant="subtle" padding="md" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#17211D]">
                <CompassIcon size={16} className="text-[#245B45] shrink-0" />
                <span>Spotted this animal?</span>
              </h3>
              <p className="mt-0.5 text-xs text-[#4E5D55]">
                Log a coarse neighborhood sighting to help guide reunion efforts.
              </p>
            </div>

            {isAuthenticated ? (
              <GlassButton
                type="button"
                variant={showSightingForm ? 'glass' : 'warm'}
                size="sm"
                onClick={() => {
                  setShowSightingForm((prev) => !prev);
                  setSightingError(null);
                }}
              >
                <CompassIcon size={14} />
                <span>{showSightingForm ? 'Close Form' : 'Report Sighting'}</span>
              </GlassButton>
            ) : (
              <GlassLinkButton href="/sign-in" variant="primary" size="sm">
                <LogInIcon size={14} />
                <span>Sign In to Report Sighting</span>
              </GlassLinkButton>
            )}
          </div>

          {sightingSuccess && (
            <GlassAlert tone="success" icon={<CheckCircleIcon size={16} />}>
              {sightingSuccess}
            </GlassAlert>
          )}

          {showSightingForm && isAuthenticated && (
            <form
              onSubmit={handleSightingSubmit}
              className="space-y-4 border-t border-[#245B45]/10 pt-4"
            >
              {sightingError && (
                <GlassAlert tone="danger" icon={<AlertTriangleIcon size={15} />}>
                  {sightingError}
                </GlassAlert>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="sighting-area"
                    className="block text-xs font-bold uppercase tracking-wider text-[#36453E] mb-1.5"
                  >
                    Coarse Sighting Area
                  </label>
                  <input
                    id="sighting-area"
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    placeholder="e.g. Near Dhanmondi Road 9A"
                    value={areaLabel}
                    onChange={(e) => setAreaLabel(e.target.value)}
                    className="liquid-input"
                  />
                </div>

                <div>
                  <label
                    htmlFor="sighting-date"
                    className="block text-xs font-bold uppercase tracking-wider text-[#36453E] mb-1.5"
                  >
                    Sighting Date
                  </label>
                  <input
                    id="sighting-date"
                    type="date"
                    required
                    value={sightingDate}
                    onChange={(e) => setSightingDate(e.target.value)}
                    className="liquid-input"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="sighting-notes"
                  className="block text-xs font-bold uppercase tracking-wider text-[#36453E] mb-1.5"
                >
                  Sighting Notes (Optional)
                </label>
                <textarea
                  id="sighting-notes"
                  rows={3}
                  maxLength={2000}
                  placeholder="Direction heading, collar visibility, behavior, nearby landmark..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="liquid-input"
                />
              </div>

              <p className="flex items-start gap-1.5 text-[11px] text-[#4E5D55]">
                <LockIcon size={13} className="text-[#245B45] shrink-0 mt-0.5" />
                <span>Coarse neighborhood or road area only — never private home addresses.</span>
              </p>

              <GlassButton
                type="submit"
                variant="primary"
                size="sm"
                disabled={submittingSighting}
                className="w-full sm:w-auto"
              >
                <SendIcon size={14} />
                <span>{submittingSighting ? 'Submitting Sighting...' : 'Submit Sighting'}</span>
              </GlassButton>
            </form>
          )}
        </GlassCard>
      )}
    </div>
  );
}

interface LostFoundMatchButtonsProps {
  matchId: string;
  currentStatus: string;
  isAuthenticated: boolean;
}

export function LostFoundMatchButtons({
  matchId,
  currentStatus,
  isAuthenticated,
}: LostFoundMatchButtonsProps) {
  const router = useRouter();
  const [status, setStatus] = useState(currentStatus);
  const [loadingAction, setLoadingAction] = useState<'confirmed' | 'rejected' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isActionable = status !== 'confirmed' && status !== 'rejected';

  if (!isAuthenticated || !isActionable) {
    return null;
  }

  const handleDecision = async (nextStatus: 'confirmed' | 'rejected') => {
    setLoadingAction(nextStatus);
    setError(null);

    try {
      const res = await fetch('/api/v1/lost-found/matches', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: matchId,
          match_status: nextStatus,
        }),
      });

      let json: ApiEnvelope | null = null;
      try {
        json = (await res.json()) as ApiEnvelope;
      } catch {
        json = null;
      }

      if (!res.ok) {
        throw new Error(json?.error?.message || 'Unable to update match verification.');
      }

      setStatus(nextStatus);
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Match update failed.');
    } finally {
      setLoadingAction(null);
    }
  };

  return (
    <div className="mt-3 space-y-2 border-t border-[#245B45]/10 pt-3">
      {error && (
        <p role="alert" className="text-[11px] font-semibold text-red-700 break-words">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <GlassButton
          type="button"
          variant="primary"
          size="sm"
          disabled={loadingAction !== null}
          onClick={() => handleDecision('confirmed')}
        >
          <CheckCircleIcon size={13} />
          <span>{loadingAction === 'confirmed' ? 'Confirming...' : 'Confirm Match'}</span>
        </GlassButton>
        <GlassButton
          type="button"
          variant="glass"
          size="sm"
          disabled={loadingAction !== null}
          onClick={() => handleDecision('rejected')}
        >
          <XIcon size={13} />
          <span>{loadingAction === 'rejected' ? 'Rejecting...' : 'Reject'}</span>
        </GlassButton>
      </div>
    </div>
  );
}
