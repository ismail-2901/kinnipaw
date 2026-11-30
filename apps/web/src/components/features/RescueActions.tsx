'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { OFFICIAL_WILDLIFE_EMERGENCY_CONFIG } from '@kinnipaw/config';
import {
  GlassAlert,
  GlassBadge,
  GlassButton,
  GlassLinkButton,
} from '@/components/ui/liquid';
import {
  ActivityIcon,
  AlertTriangleIcon,
  CheckCircleIcon,
  LogInIcon,
  ShieldCheckIcon,
  UsersIcon,
} from '@/components/ui/icons';

interface ApiEnvelope {
  data?: unknown;
  error?: { code?: string; message?: string };
}

interface RescueActionsProps {
  caseId: string;
  caseStatus: string;
  isWildlife: boolean;
  isAuthenticated: boolean;
  isReporter: boolean;
  isAssignedResponder: boolean;
}

export function RescueActions({
  caseId,
  caseStatus,
  isWildlife,
  isAuthenticated,
  isReporter,
  isAssignedResponder,
}: RescueActionsProps) {
  const router = useRouter();
  const [status, setStatus] = useState(caseStatus);
  const [assigned, setAssigned] = useState(isAssignedResponder);
  const [notes, setNotes] = useState('');
  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const isClosedOrResolved = status === 'resolved' || status === 'closed';
  const canUpdateStatus = (assigned || isReporter) && !isClosedOrResolved;

  const handleVolunteer = async () => {
    if (isWildlife || loadingAction) return;
    setLoadingAction('assign');
    setError(null);
    setSuccessMsg(null);

    try {
      const res = await fetch(`/api/v1/rescue/${encodeURIComponent(caseId)}/assign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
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
        setError('Please sign in to volunteer for this rescue case.');
        return;
      }

      if (!res.ok) {
        throw new Error(json?.error?.message || 'Unable to assign volunteer right now.');
      }

      setAssigned(true);
      setStatus('assigned');
      setNotes('');
      setSuccessMsg('You are now assigned as a volunteer responder for this case.');
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Volunteer assignment failed.');
    } finally {
      setLoadingAction(null);
    }
  };

  const handleStatusUpdate = async (nextStatus: 'in_progress' | 'resolved') => {
    if (loadingAction) return;
    setLoadingAction(nextStatus);
    setError(null);
    setSuccessMsg(null);

    try {
      const res = await fetch(`/api/v1/rescue/${encodeURIComponent(caseId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          case_status: nextStatus,
          notes:
            notes.trim() ||
            (nextStatus === 'in_progress'
              ? 'Responder en route / actively assisting.'
              : 'Rescue case resolved.'),
        }),
      });

      let json: ApiEnvelope | null = null;
      try {
        json = (await res.json()) as ApiEnvelope;
      } catch {
        json = null;
      }

      if (!res.ok) {
        throw new Error(json?.error?.message || 'Failed to update case status.');
      }

      setStatus(nextStatus);
      setNotes('');
      setSuccessMsg(
        nextStatus === 'resolved'
          ? 'Case marked as resolved.'
          : 'Case status updated to In Progress.'
      );
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setLoadingAction(null);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="mt-4 rounded-2xl liquid-glass-subtle p-4 text-center space-y-3">
        <p className="text-xs text-[#4E5D55]">
          Sign in to volunteer or coordinate rescue status updates.
        </p>
        <GlassLinkButton href="/sign-in" variant="primary" size="sm" className="w-full">
          <LogInIcon size={14} />
          <span>Sign In to Respond</span>
        </GlassLinkButton>
      </div>
    );
  }

  return (
    <div className="mt-4 space-y-3">
      {error && (
        <GlassAlert tone="danger" icon={<AlertTriangleIcon size={15} />}>
          {error}
        </GlassAlert>
      )}

      {successMsg && (
        <GlassAlert tone="success" icon={<CheckCircleIcon size={15} />}>
          {successMsg}
        </GlassAlert>
      )}

      {isClosedOrResolved ? (
        <div className="rounded-2xl liquid-glass-subtle p-4 text-center">
          <GlassBadge tone="emerald" icon={<CheckCircleIcon size={13} />} className="capitalize">
            Case {status}
          </GlassBadge>
          <p className="mt-2 text-xs text-[#4E5D55]">
            Thank you to everyone who supported this rescue coordination.
          </p>
        </div>
      ) : (
        <>
          {/* Wildlife Act 2026 statutory safeguard: disable community self-assignment */}
          {isWildlife ? (
            <div className="space-y-2.5">
              <GlassAlert
                tone="wildlife"
                icon={<ShieldCheckIcon size={17} className="text-emerald-300" />}
                title="Wildlife Self-Assignment Disabled"
              >
                Under the Wildlife (Conservation and Security) Act, 2026 (Act No. 86 of 2026),
                private community self-assignment is disabled for protected wildlife. Contact the{' '}
                {OFFICIAL_WILDLIFE_EMERGENCY_CONFIG.authority} immediately: Hotlines{' '}
                <strong className="text-white">
                  {OFFICIAL_WILDLIFE_EMERGENCY_CONFIG.hotlines[0]}
                </strong>{' '}
                /{' '}
                <strong className="text-white">
                  {OFFICIAL_WILDLIFE_EMERGENCY_CONFIG.hotlines[1]}
                </strong>{' '}
                | National Helpline{' '}
                <strong className="text-white">
                  {OFFICIAL_WILDLIFE_EMERGENCY_CONFIG.nationalHelpline}
                </strong>
                .
              </GlassAlert>
              <GlassButton
                type="button"
                variant="glass"
                size="sm"
                disabled
                aria-disabled="true"
                className="w-full"
              >
                <ShieldCheckIcon size={14} />
                <span>Route to Authorized Wildlife Authorities</span>
              </GlassButton>
            </div>
          ) : (
            !assigned && (
              <div className="rounded-2xl liquid-glass-subtle p-4 space-y-3">
                <div>
                  <label
                    htmlFor={`volunteer-note-${caseId}`}
                    className="block text-[11px] font-bold uppercase tracking-wider text-[#36453E] mb-1.5"
                  >
                    Coordination Note (Optional)
                  </label>
                  <input
                    id={`volunteer-note-${caseId}`}
                    type="text"
                    maxLength={1000}
                    placeholder="e.g. Bringing carrier, 15 mins away"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="liquid-input text-xs"
                  />
                </div>
                <GlassButton
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={loadingAction !== null}
                  onClick={handleVolunteer}
                  className="w-full"
                >
                  <UsersIcon size={15} />
                  <span>
                    {loadingAction === 'assign' ? 'Assigning...' : 'Volunteer to Help'}
                  </span>
                </GlassButton>
              </div>
            )
          )}

          {/* Responder / Reporter Status Controls */}
          {canUpdateStatus && (
            <div className="rounded-2xl liquid-glass-subtle p-4 space-y-3 border-t border-[#245B45]/10">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#245B45]">
                Update Rescue Status
              </p>
              <div>
                <label
                  htmlFor={`status-note-${caseId}`}
                  className="block text-[11px] font-semibold text-[#4E5D55] mb-1"
                >
                  Status Update Note (Optional)
                </label>
                <input
                  id={`status-note-${caseId}`}
                  type="text"
                  maxLength={1000}
                  placeholder={
                    isWildlife
                      ? 'e.g. Handed over to Forest Dept rescue team'
                      : 'e.g. Animal stabilized and en route to clinic'
                  }
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="liquid-input text-xs"
                />
              </div>

              <div className="flex flex-col gap-2">
                {status !== 'in_progress' && (
                  <GlassButton
                    type="button"
                    variant="warm"
                    size="sm"
                    disabled={loadingAction !== null}
                    onClick={() => handleStatusUpdate('in_progress')}
                    className="w-full"
                  >
                    <ActivityIcon size={14} />
                    <span>
                      {loadingAction === 'in_progress' ? 'Updating...' : 'Mark In Progress'}
                    </span>
                  </GlassButton>
                )}

                <GlassButton
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={loadingAction !== null}
                  onClick={() => handleStatusUpdate('resolved')}
                  className="w-full"
                >
                  <CheckCircleIcon size={14} />
                  <span>{loadingAction === 'resolved' ? 'Resolving...' : 'Mark Resolved'}</span>
                </GlassButton>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
