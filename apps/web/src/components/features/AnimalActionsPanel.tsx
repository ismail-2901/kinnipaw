'use client';

import React, { useState } from 'react';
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
  ArrowRightIcon,
  BellIcon,
  CheckCircleIcon,
  HeartIcon,
  LockIcon,
  LogInIcon,
  PlusIcon,
  ShieldCheckIcon,
  StethoscopeIcon,
} from '@/components/ui/icons';

type ActionTab = 'health' | 'reminder' | 'adoption';
type HealthRecordType = 'checkup' | 'surgery' | 'diagnosis' | 'test' | 'other';
type ReminderType = 'vaccination' | 'medication' | 'checkup' | 'grooming' | 'other';
type ListingStatus = 'active' | 'draft';

export interface AnimalActionsPanelProps {
  animalId: string;
  animalName: string;
  speciesName: string;
  isDomestic: boolean;
}

function getTodayDateString(): string {
  // Deterministic Asia/Dhaka YYYY-MM-DD date string
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Asia/Dhaka',
  }).formatToParts(new Date());

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

async function safeParseJson(res: Response): Promise<{
  data?: Record<string, unknown> | null;
  error?: { code?: string; message?: string } | null;
} | null> {
  try {
    return (await res.json()) as {
      data?: Record<string, unknown> | null;
      error?: { code?: string; message?: string } | null;
    };
  } catch {
    return null;
  }
}

export function AnimalActionsPanel({
  animalId,
  animalName,
  speciesName,
  isDomestic,
}: AnimalActionsPanelProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ActionTab>('health');

  // Health record form state
  const [recordType, setRecordType] = useState<HealthRecordType>('checkup');
  const [healthTitle, setHealthTitle] = useState('');
  const [occurredDate, setOccurredDate] = useState<string>(() => getTodayDateString());
  const [providerName, setProviderName] = useState('');
  const [healthNotes, setHealthNotes] = useState('');
  const [healthLoading, setHealthLoading] = useState(false);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [healthAuthError, setHealthAuthError] = useState(false);
  const [healthSuccess, setHealthSuccess] = useState<string | null>(null);

  // Reminder form state
  const [reminderType, setReminderType] = useState<ReminderType>('vaccination');
  const [reminderTitle, setReminderTitle] = useState('');
  const [dueDate, setDueDate] = useState<string>(() => getTodayDateString());
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurrenceDays, setRecurrenceDays] = useState('30');
  const [reminderLoading, setReminderLoading] = useState(false);
  const [reminderError, setReminderError] = useState<string | null>(null);
  const [reminderAuthError, setReminderAuthError] = useState(false);
  const [reminderSuccess, setReminderSuccess] = useState<string | null>(null);

  // Lawful adoption form state
  const [adoptionDescription, setAdoptionDescription] = useState('');
  const [adoptionRequirements, setAdoptionRequirements] = useState('');
  const [feeDescription, setFeeDescription] = useState('');
  const [listingStatus, setListingStatus] = useState<ListingStatus>('active');
  const [adoptionLoading, setAdoptionLoading] = useState(false);
  const [adoptionError, setAdoptionError] = useState<string | null>(null);
  const [adoptionAuthError, setAdoptionAuthError] = useState(false);
  const [createdListingId, setCreatedListingId] = useState<string | null>(null);
  const [adoptionSuccess, setAdoptionSuccess] = useState<string | null>(null);

  const handleHealthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = healthTitle.trim();
    if (!trimmedTitle) {
      setHealthError('Please enter a title for this health record.');
      return;
    }

    setHealthLoading(true);
    setHealthError(null);
    setHealthAuthError(false);
    setHealthSuccess(null);

    try {
      const occurredAtIso = `${occurredDate}T12:00:00+06:00`;
      const res = await fetch(`/api/v1/animals/${animalId}/health`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          record_type: recordType,
          title: trimmedTitle,
          occurred_at: occurredAtIso,
          provider_name: providerName.trim() || undefined,
          notes: healthNotes.trim() || undefined,
        }),
      });

      const json = await safeParseJson(res);
      if (!res.ok) {
        if (res.status === 401) {
          setHealthAuthError(true);
          setHealthError('Please sign in again to log private health records.');
          return;
        }
        setHealthError(json?.error?.message || `Failed to save health record (HTTP ${res.status}).`);
        return;
      }

      setHealthTitle('');
      setProviderName('');
      setHealthNotes('');
      setHealthSuccess('Private health record saved to this care passport.');
      router.refresh();
    } catch (err: unknown) {
      setHealthError(
        err instanceof Error ? err.message : 'Network error saving health record.'
      );
    } finally {
      setHealthLoading(false);
    }
  };

  const handleReminderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = reminderTitle.trim();
    if (!trimmedTitle) {
      setReminderError('Please enter a title for this care reminder.');
      return;
    }

    let parsedInterval: number | null = null;
    if (isRecurring) {
      const num = Number.parseInt(recurrenceDays, 10);
      if (!Number.isFinite(num) || num < 1 || num > 365) {
        setReminderError('Recurrence interval must be between 1 and 365 days.');
        return;
      }
      parsedInterval = num;
    }

    setReminderLoading(true);
    setReminderError(null);
    setReminderAuthError(false);
    setReminderSuccess(null);

    try {
      const res = await fetch(`/api/v1/animals/${animalId}/reminders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reminder_type: reminderType,
          title: trimmedTitle,
          due_date: dueDate,
          is_recurring: isRecurring,
          recurrence_interval_days: isRecurring ? parsedInterval : null,
        }),
      });

      const json = await safeParseJson(res);
      if (!res.ok) {
        if (res.status === 401) {
          setReminderAuthError(true);
          setReminderError('Please sign in again to schedule care reminders.');
          return;
        }
        setReminderError(
          json?.error?.message || `Failed to create care reminder (HTTP ${res.status}).`
        );
        return;
      }

      setReminderTitle('');
      setIsRecurring(false);
      setRecurrenceDays('30');
      setReminderSuccess('Care reminder added to your private schedule.');
      router.refresh();
    } catch (err: unknown) {
      setReminderError(
        err instanceof Error ? err.message : 'Network error creating care reminder.'
      );
    } finally {
      setReminderLoading(false);
    }
  };

  const handleAdoptionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isDomestic) return;

    setAdoptionLoading(true);
    setAdoptionError(null);
    setAdoptionAuthError(false);
    setAdoptionSuccess(null);
    setCreatedListingId(null);

    try {
      const res = await fetch('/api/v1/adoption/listings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          animal_id: animalId,
          description: adoptionDescription.trim() || undefined,
          adoption_requirements: adoptionRequirements.trim() || undefined,
          fee_description: feeDescription.trim() || undefined,
          listing_status: listingStatus,
        }),
      });

      const json = await safeParseJson(res);
      if (!res.ok) {
        if (res.status === 401) {
          setAdoptionAuthError(true);
          setAdoptionError('Please sign in again to create an adoption listing.');
          return;
        }
        setAdoptionError(
          json?.error?.message || `Failed to create adoption listing (HTTP ${res.status}).`
        );
        return;
      }

      const listingId = typeof json?.data?.id === 'string' ? json.data.id : null;
      setCreatedListingId(listingId);
      setAdoptionDescription('');
      setAdoptionRequirements('');
      setFeeDescription('');
      setAdoptionSuccess(
        listingStatus === 'active'
          ? `${animalName} is now listed for lawful adoption.`
          : `Draft adoption listing saved for ${animalName}.`
      );
      router.refresh();
    } catch (err: unknown) {
      setAdoptionError(
        err instanceof Error ? err.message : 'Network error creating adoption listing.'
      );
    } finally {
      setAdoptionLoading(false);
    }
  };

  return (
    <GlassCard variant="strong" padding="lg" className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-[#17211D]">Guardian Quick Actions</h2>
          <p className="mt-0.5 text-xs text-[#4E5D55]">
            Log private health visits, schedule care reminders, or responsibly rehome {animalName}.
          </p>
        </div>
        <GlassBadge tone="forest" icon={<ShieldCheckIcon size={12} />}>
          Owner Controls
        </GlassBadge>
      </div>

      {/* Liquid Glass Action Tabs */}
      <div
        role="tablist"
        aria-label="Guardian actions for this animal"
        className="flex flex-wrap gap-2 border-b border-[#245B45]/10 pb-4"
      >
        <button
          type="button"
          role="tab"
          id="tab-health"
          aria-selected={activeTab === 'health'}
          aria-controls="panel-health"
          onClick={() => setActiveTab('health')}
          className={activeTab === 'health' ? 'liquid-pill liquid-pill-active' : 'liquid-pill'}
        >
          <StethoscopeIcon size={14} />
          <span>Log Health Record</span>
        </button>

        <button
          type="button"
          role="tab"
          id="tab-reminder"
          aria-selected={activeTab === 'reminder'}
          aria-controls="panel-reminder"
          onClick={() => setActiveTab('reminder')}
          className={activeTab === 'reminder' ? 'liquid-pill liquid-pill-active' : 'liquid-pill'}
        >
          <BellIcon size={14} />
          <span>Add Care Reminder</span>
        </button>

        <button
          type="button"
          role="tab"
          id="tab-adoption"
          aria-selected={activeTab === 'adoption'}
          aria-controls="panel-adoption"
          onClick={() => setActiveTab('adoption')}
          className={activeTab === 'adoption' ? 'liquid-pill liquid-pill-active' : 'liquid-pill'}
        >
          {isDomestic ? <HeartIcon size={14} /> : <LockIcon size={14} />}
          <span>List for Lawful Adoption</span>
        </button>
      </div>

      {/* Panel 1: Log Health Record */}
      {activeTab === 'health' && (
        <div id="panel-health" role="tabpanel" aria-labelledby="tab-health" className="space-y-4">
          {healthError && (
            <GlassAlert
              tone={healthAuthError ? 'warning' : 'danger'}
              icon={
                <AlertTriangleIcon
                  size={17}
                  className={healthAuthError ? 'text-[#8C4328]' : 'text-red-700'}
                />
              }
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>{healthError}</span>
                {healthAuthError && (
                  <GlassLinkButton href="/sign-in" variant="primary" size="sm">
                    <LogInIcon size={14} />
                    <span>Sign In</span>
                  </GlassLinkButton>
                )}
              </div>
            </GlassAlert>
          )}

          {healthSuccess && (
            <GlassAlert
              tone="success"
              icon={<CheckCircleIcon size={17} className="text-emerald-700" />}
            >
              {healthSuccess}
            </GlassAlert>
          )}

          <form onSubmit={handleHealthSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="health-record-type"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[#17211D]"
                >
                  Record Type *
                </label>
                <select
                  id="health-record-type"
                  value={recordType}
                  onChange={(e) => setRecordType(e.target.value as HealthRecordType)}
                  className="liquid-input"
                >
                  <option value="checkup">Routine Checkup</option>
                  <option value="diagnosis">Veterinary Diagnosis</option>
                  <option value="test">Diagnostic Test / Lab</option>
                  <option value="surgery">Surgery / Procedure</option>
                  <option value="other">Other Health Note</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="health-occurred-date"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[#17211D]"
                >
                  Visit / Record Date *
                </label>
                <input
                  id="health-occurred-date"
                  type="date"
                  required
                  value={occurredDate}
                  onChange={(e) => setOccurredDate(e.target.value)}
                  className="liquid-input"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="health-title"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[#17211D]"
                >
                  Title *
                </label>
                <input
                  id="health-title"
                  type="text"
                  required
                  maxLength={100}
                  value={healthTitle}
                  onChange={(e) => setHealthTitle(e.target.value)}
                  placeholder="e.g. Annual Wellness Exam"
                  className="liquid-input"
                />
              </div>

              <div>
                <label
                  htmlFor="health-provider"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[#17211D]"
                >
                  Clinic / Veterinarian (optional)
                </label>
                <input
                  id="health-provider"
                  type="text"
                  maxLength={100}
                  value={providerName}
                  onChange={(e) => setProviderName(e.target.value)}
                  placeholder="e.g. Central Vet Clinic Dhaka"
                  className="liquid-input"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="health-notes"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[#17211D]"
              >
                Private Notes (optional)
              </label>
              <textarea
                id="health-notes"
                rows={3}
                maxLength={2000}
                value={healthNotes}
                onChange={(e) => setHealthNotes(e.target.value)}
                placeholder="Observations, weight, follow-up instructions..."
                className="liquid-input resize-y"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="inline-flex items-center gap-1.5 text-xs text-[#4E5D55]">
                <LockIcon size={13} className="text-[#245B45]" />
                <span>Stored privately — visible only to you.</span>
              </span>
              <GlassButton type="submit" variant="primary" size="md" disabled={healthLoading}>
                <PlusIcon size={15} />
                <span>{healthLoading ? 'Saving Record...' : 'Save Health Record'}</span>
              </GlassButton>
            </div>
          </form>
        </div>
      )}

      {/* Panel 2: Add Care Reminder */}
      {activeTab === 'reminder' && (
        <div
          id="panel-reminder"
          role="tabpanel"
          aria-labelledby="tab-reminder"
          className="space-y-4"
        >
          {reminderError && (
            <GlassAlert
              tone={reminderAuthError ? 'warning' : 'danger'}
              icon={
                <AlertTriangleIcon
                  size={17}
                  className={reminderAuthError ? 'text-[#8C4328]' : 'text-red-700'}
                />
              }
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>{reminderError}</span>
                {reminderAuthError && (
                  <GlassLinkButton href="/sign-in" variant="primary" size="sm">
                    <LogInIcon size={14} />
                    <span>Sign In</span>
                  </GlassLinkButton>
                )}
              </div>
            </GlassAlert>
          )}

          {reminderSuccess && (
            <GlassAlert
              tone="success"
              icon={<CheckCircleIcon size={17} className="text-emerald-700" />}
            >
              {reminderSuccess}
            </GlassAlert>
          )}

          <form onSubmit={handleReminderSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reminder-type"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[#17211D]"
                >
                  Reminder Type *
                </label>
                <select
                  id="reminder-type"
                  value={reminderType}
                  onChange={(e) => setReminderType(e.target.value as ReminderType)}
                  className="liquid-input"
                >
                  <option value="vaccination">Vaccination</option>
                  <option value="medication">Medication / Deworming</option>
                  <option value="checkup">Vet Checkup</option>
                  <option value="grooming">Grooming &amp; Hygiene</option>
                  <option value="other">Other Care Task</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="reminder-due-date"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[#17211D]"
                >
                  Due Date *
                </label>
                <input
                  id="reminder-due-date"
                  type="date"
                  required
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="liquid-input"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="reminder-title"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[#17211D]"
              >
                Reminder Title *
              </label>
              <input
                id="reminder-title"
                type="text"
                required
                maxLength={100}
                value={reminderTitle}
                onChange={(e) => setReminderTitle(e.target.value)}
                placeholder="e.g. Rabies Booster Renewal"
                className="liquid-input"
              />
            </div>

            <div className="liquid-glass-subtle flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
              <label
                htmlFor="reminder-recurring"
                className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-[#17211D]"
              >
                <input
                  id="reminder-recurring"
                  type="checkbox"
                  checked={isRecurring}
                  onChange={(e) => setIsRecurring(e.target.checked)}
                  className="h-4 w-4 rounded border-[#245B45]/30 accent-[#245B45]"
                />
                <span>Repeat this reminder automatically</span>
              </label>

              {isRecurring && (
                <div className="flex items-center gap-2">
                  <label htmlFor="reminder-interval" className="text-xs font-medium text-[#4E5D55]">
                    Every
                  </label>
                  <input
                    id="reminder-interval"
                    type="number"
                    min={1}
                    max={365}
                    value={recurrenceDays}
                    onChange={(e) => setRecurrenceDays(e.target.value)}
                    className="liquid-input w-24 py-1.5 text-center"
                  />
                  <span className="text-xs font-medium text-[#4E5D55]">days</span>
                </div>
              )}
            </div>

            <div className="flex justify-end pt-1">
              <GlassButton type="submit" variant="primary" size="md" disabled={reminderLoading}>
                <BellIcon size={15} />
                <span>{reminderLoading ? 'Scheduling...' : 'Add Care Reminder'}</span>
              </GlassButton>
            </div>
          </form>
        </div>
      )}

      {/* Panel 3: List for Lawful Adoption */}
      {activeTab === 'adoption' && (
        <div
          id="panel-adoption"
          role="tabpanel"
          aria-labelledby="tab-adoption"
          className="space-y-4"
        >
          {!isDomestic ? (
            <div className="space-y-4">
              <GlassAlert
                tone="wildlife"
                icon={<ShieldCheckIcon size={18} className="text-emerald-300" />}
                title="Adoption Listing Disabled — Wildlife Act 2026 Safeguard"
              >
                <p className="leading-relaxed">
                  <strong>{speciesName}</strong> is classified as a protected or non-domestic
                  species. Under the Bangladesh Wildlife (Conservation and Security) Act, 2026 (Act
                  No. 86 of 2026), listing non-domestic or wild fauna for adoption, transfer, or
                  trade is strictly prohibited.
                </p>
                <p className="mt-2 leading-relaxed text-emerald-100/90">
                  If this animal requires emergency care or safe rehabilitation, coordinate with
                  authorized forestry or accredited wildlife rescue responders instead.
                </p>
              </GlassAlert>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <GlassLinkButton href="/rescue" variant="warm" size="sm">
                  <span>Open Rescue Coordination</span>
                  <ArrowRightIcon size={14} />
                </GlassLinkButton>
                <GlassButton type="button" variant="primary" size="md" disabled>
                  <LockIcon size={15} />
                  <span>Listing Restricted</span>
                </GlassButton>
              </div>
            </div>
          ) : (
            <>
              {adoptionError && (
                <GlassAlert
                  tone={adoptionAuthError ? 'warning' : 'danger'}
                  icon={
                    <AlertTriangleIcon
                      size={17}
                      className={adoptionAuthError ? 'text-[#8C4328]' : 'text-red-700'}
                    />
                  }
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>{adoptionError}</span>
                    {adoptionAuthError && (
                      <GlassLinkButton href="/sign-in" variant="primary" size="sm">
                        <LogInIcon size={14} />
                        <span>Sign In</span>
                      </GlassLinkButton>
                    )}
                  </div>
                </GlassAlert>
              )}

              {adoptionSuccess && (
                <GlassAlert
                  tone="success"
                  icon={<CheckCircleIcon size={17} className="text-emerald-700" />}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span>{adoptionSuccess}</span>
                    {createdListingId && (
                      <GlassLinkButton
                        href={`/adoption/${createdListingId}`}
                        variant="glass"
                        size="sm"
                      >
                        <span>View Listing</span>
                        <ArrowRightIcon size={14} />
                      </GlassLinkButton>
                    )}
                  </div>
                </GlassAlert>
              )}

              <form onSubmit={handleAdoptionSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="adoption-description"
                    className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[#17211D]"
                  >
                    Adoption Story &amp; Temperament (optional)
                  </label>
                  <textarea
                    id="adoption-description"
                    rows={3}
                    maxLength={2000}
                    value={adoptionDescription}
                    onChange={(e) => setAdoptionDescription(e.target.value)}
                    placeholder={`Describe ${animalName}'s personality, daily routine, and ideal home...`}
                    className="liquid-input resize-y"
                  />
                </div>

                <div>
                  <label
                    htmlFor="adoption-requirements"
                    className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[#17211D]"
                  >
                    Home Setup &amp; Screening Requirements (optional)
                  </label>
                  <textarea
                    id="adoption-requirements"
                    rows={3}
                    maxLength={2000}
                    value={adoptionRequirements}
                    onChange={(e) => setAdoptionRequirements(e.target.value)}
                    placeholder="e.g. Secured balcony/netting, indoor home, commitment to routine vaccinations..."
                    className="liquid-input resize-y"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="adoption-fee-description"
                      className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[#17211D]"
                    >
                      Adoption Terms (optional)
                    </label>
                    <input
                      id="adoption-fee-description"
                      type="text"
                      maxLength={500}
                      value={feeDescription}
                      onChange={(e) => setFeeDescription(e.target.value)}
                      placeholder="Free Adoption (non-commercial)"
                      className="liquid-input"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="adoption-listing-status"
                      className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[#17211D]"
                    >
                      Listing Visibility
                    </label>
                    <select
                      id="adoption-listing-status"
                      value={listingStatus}
                      onChange={(e) => setListingStatus(e.target.value as ListingStatus)}
                      className="liquid-input"
                    >
                      <option value="active">Publish Immediately (Active)</option>
                      <option value="draft">Save as Draft</option>
                    </select>
                  </div>
                </div>

                <GlassAlert
                  tone="info"
                  icon={<ShieldCheckIcon size={16} className="text-[#245B45]" />}
                >
                  KINNIPAW supports responsible, non-commercial rehoming for domestic animals only.
                  Commercial sales and breeding exploitation are prohibited.
                </GlassAlert>

                <div className="flex justify-end pt-1">
                  <GlassButton
                    type="submit"
                    variant="primary"
                    size="md"
                    disabled={adoptionLoading}
                  >
                    <HeartIcon size={15} />
                    <span>
                      {adoptionLoading
                        ? 'Publishing Listing...'
                        : listingStatus === 'active'
                          ? 'Publish Adoption Listing'
                          : 'Save Draft Listing'}
                    </span>
                  </GlassButton>
                </div>
              </form>
            </>
          )}
        </div>
      )}
    </GlassCard>
  );
}
