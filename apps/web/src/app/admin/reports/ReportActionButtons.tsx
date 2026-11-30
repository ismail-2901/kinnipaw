'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { GlassAlert, GlassBadge, GlassButton } from '@/components/ui/liquid';
import { AlertTriangleIcon, CheckCircleIcon, XIcon } from '@/components/ui/icons';

type ModerationAction = 'none' | 'delete_content' | 'suspend_user';
type ReportDecisionStatus = 'resolved' | 'dismissed';

interface ReportActionButtonsProps {
  reportId: string;
  canDeleteContent?: boolean;
  canSuspendUser?: boolean;
}

interface ApiEnvelope {
  data?: unknown;
  error?: { code?: string; message?: string };
}

export function ReportActionButtons({
  reportId,
  canDeleteContent = true,
  canSuspendUser = true,
}: ReportActionButtonsProps) {
  const router = useRouter();
  const [selectedAction, setSelectedAction] = useState<ModerationAction>('none');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [completedLabel, setCompletedLabel] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastAttemptStatus, setLastAttemptStatus] = useState<ReportDecisionStatus | null>(null);

  const handleAction = async (status: ReportDecisionStatus) => {
    setLoading(true);
    setErrorMsg(null);
    setLastAttemptStatus(status);

    const actionToSend: ModerationAction = status === 'dismissed' ? 'none' : selectedAction;
    const notesToSend =
      notes.trim() || `Marked as ${status} via Admin Moderation Queue`;

    try {
      const res = await fetch(`/api/v1/admin/reports/${encodeURIComponent(reportId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          report_status: status,
          action: actionToSend,
          notes: notesToSend,
        }),
      });

      let json: ApiEnvelope | null = null;
      try {
        json = (await res.json()) as ApiEnvelope;
      } catch {
        json = null;
      }

      if (!res.ok) {
        setErrorMsg(json?.error?.message || 'Moderation action failed. Please retry.');
        return;
      }

      setCompletedLabel(status === 'resolved' ? 'Resolved' : 'Dismissed');
      router.refresh();
    } catch {
      setErrorMsg('Network error while contacting moderation API.');
    } finally {
      setLoading(false);
    }
  };

  if (completedLabel) {
    return (
      <div className="flex items-center justify-end">
        <GlassBadge tone="emerald" icon={<CheckCircleIcon size={13} />}>
          {completedLabel}
        </GlassBadge>
      </div>
    );
  }

  return (
    <div className="space-y-2.5 rounded-2xl liquid-glass-subtle p-3.5">
      <div>
        <label
          htmlFor={`mod-action-${reportId}`}
          className="block text-[10px] font-bold uppercase tracking-wider text-[#36453E] mb-1"
        >
          Enforcement Action
        </label>
        <select
          id={`mod-action-${reportId}`}
          value={selectedAction}
          onChange={(e) => setSelectedAction(e.target.value as ModerationAction)}
          disabled={loading}
          className="liquid-input py-1.5 text-xs"
        >
          <option value="none">No content/account enforcement (status only)</option>
          <option value="delete_content" disabled={!canDeleteContent}>
            Hide / unpublish reported content{!canDeleteContent ? ' (N/A for target)' : ''}
          </option>
          <option value="suspend_user" disabled={!canSuspendUser}>
            Suspend reported user account{!canSuspendUser ? ' (N/A for target)' : ''}
          </option>
        </select>
      </div>

      <div>
        <label
          htmlFor={`mod-notes-${reportId}`}
          className="block text-[10px] font-bold uppercase tracking-wider text-[#36453E] mb-1"
        >
          Audit Notes (Optional)
        </label>
        <input
          id={`mod-notes-${reportId}`}
          type="text"
          maxLength={1000}
          placeholder="Document moderation rationale..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          disabled={loading}
          className="liquid-input py-1.5 text-xs"
        />
      </div>

      {errorMsg && (
        <GlassAlert tone="danger" icon={<AlertTriangleIcon size={14} />} className="p-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="break-words">{errorMsg}</span>
            {lastAttemptStatus && (
              <GlassButton
                type="button"
                variant="glass"
                size="sm"
                disabled={loading}
                onClick={() => handleAction(lastAttemptStatus)}
              >
                Retry
              </GlassButton>
            )}
          </div>
        </GlassAlert>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        <GlassButton
          type="button"
          variant={selectedAction === 'none' ? 'primary' : 'danger'}
          size="sm"
          disabled={loading}
          onClick={() => handleAction('resolved')}
          aria-label="Mark report resolved"
          className="flex-1"
        >
          <CheckCircleIcon size={14} />
          <span>{loading ? 'Saving...' : 'Resolve'}</span>
        </GlassButton>
        <GlassButton
          type="button"
          variant="glass"
          size="sm"
          disabled={loading}
          onClick={() => handleAction('dismissed')}
          aria-label="Dismiss report"
          className="flex-1"
        >
          <XIcon size={14} />
          <span>{loading ? '...' : 'Dismiss'}</span>
        </GlassButton>
      </div>
    </div>
  );
}
