'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangleIcon } from '@/components/ui/icons';

export interface SpeciesOption {
  id: string;
  name: string;
  common_name?: string | null;
  scientific_name?: string | null;
  slug?: string | null;
  is_domestic: boolean;
  jurisdiction_notes?: string | null;
}

export interface SpeciesSelectProps {
  id?: string;
  name?: string;
  value: string;
  onChange: (speciesId: string) => void;
  onSelectSpecies?: (species: SpeciesOption | undefined) => void;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  autoSelectFirst?: boolean;
  defaultSlug?: string;
  className?: string;
  ariaDescribedBy?: string;
}

// Module-level in-memory cache so subsequent mounts load instantaneously
let cachedSpecies: SpeciesOption[] | null = null;
let inFlightSpeciesRequest: Promise<SpeciesOption[]> | null = null;

async function fetchSpeciesTaxonomy(forceRefresh = false): Promise<SpeciesOption[]> {
  if (!forceRefresh && cachedSpecies !== null) {
    return cachedSpecies;
  }

  if (!forceRefresh && inFlightSpeciesRequest !== null) {
    return inFlightSpeciesRequest;
  }

  const request = (async () => {
    const res = await fetch('/api/v1/taxonomy/species', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });

    let json: { data?: unknown; error?: { message?: string } | null } | null = null;
    try {
      json = (await res.json()) as { data?: unknown; error?: { message?: string } | null };
    } catch {
      json = null;
    }

    if (!res.ok) {
      throw new Error(json?.error?.message || `Failed to load species (${res.status})`);
    }

    const items = Array.isArray(json?.data) ? (json.data as SpeciesOption[]) : [];
    cachedSpecies = items;
    return items;
  })();

  inFlightSpeciesRequest = request;

  try {
    return await request;
  } finally {
    if (inFlightSpeciesRequest === request) {
      inFlightSpeciesRequest = null;
    }
  }
}

export function SpeciesSelect({
  id = 'species-select',
  name = 'species_id',
  value,
  onChange,
  onSelectSpecies,
  required = false,
  disabled = false,
  placeholder = 'Select a species...',
  autoSelectFirst = false,
  defaultSlug,
  className = '',
  ariaDescribedBy,
}: SpeciesSelectProps) {
  const [speciesList, setSpeciesList] = useState<SpeciesOption[]>(() => cachedSpecies ?? []);
  const [loading, setLoading] = useState<boolean>(() => cachedSpecies === null);
  const [error, setError] = useState<string | null>(null);

  const onChangeRef = useRef(onChange);
  const onSelectSpeciesRef = useRef(onSelectSpecies);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    onSelectSpeciesRef.current = onSelectSpecies;
  }, [onSelectSpecies]);

  const loadSpecies = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    setError(null);
    try {
      const items = await fetchSpeciesTaxonomy(forceRefresh);
      setSpeciesList(items);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unable to load species list right now.';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (cachedSpecies !== null) {
      setSpeciesList(cachedSpecies);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);

    fetchSpeciesTaxonomy(false)
      .then((items) => {
        if (!active) return;
        setSpeciesList(items);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const message =
          err instanceof Error ? err.message : 'Unable to load species list right now.';
        setError(message);
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Auto-select initial species if requested and value is empty, and keep onSelectSpecies in sync
  useEffect(() => {
    if (speciesList.length === 0) return;

    if (!value && autoSelectFirst) {
      const preferred = defaultSlug
        ? speciesList.find((s) => s.slug?.toLowerCase() === defaultSlug.toLowerCase())
        : undefined;
      const initial = preferred || speciesList[0];
      if (initial) {
        onChangeRef.current(initial.id);
        onSelectSpeciesRef.current?.(initial);
      }
      return;
    }

    if (value) {
      const matched = speciesList.find((s) => s.id === value);
      onSelectSpeciesRef.current?.(matched);
    } else {
      onSelectSpeciesRef.current?.(undefined);
    }
  }, [speciesList, value, autoSelectFirst, defaultSlug]);

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label="Loading species options"
        className={`liquid-skeleton h-[44px] w-full rounded-2xl border border-[#245B45]/12 ${className}`.trim()}
      />
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-red-500/25 bg-red-50/75 px-3.5 py-2.5 text-xs text-red-900"
      >
        <span className="inline-flex min-w-0 items-center gap-2">
          <AlertTriangleIcon size={15} className="shrink-0 text-red-700" />
          <span className="break-words">{error}</span>
        </span>
        <button
          type="button"
          onClick={() => void loadSpecies(true)}
          className="liquid-pill shrink-0 px-3 py-1 text-xs text-[#1B4736]"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <select
      id={id}
      name={name}
      value={value}
      required={required}
      disabled={disabled || speciesList.length === 0}
      aria-describedby={ariaDescribedBy}
      onChange={(e) => {
        const nextId = e.target.value;
        onChange(nextId);
        const selected = speciesList.find((s) => s.id === nextId);
        onSelectSpecies?.(selected);
      }}
      className={`liquid-input ${className}`.trim()}
    >
      {(!autoSelectFirst || !value) && (
        <option value="">
          {speciesList.length === 0 ? 'No species available' : placeholder}
        </option>
      )}
      {speciesList.map((s) => {
        const label = s.common_name || s.name;
        return (
          <option key={s.id} value={s.id}>
            {s.is_domestic === false ? `${label} (Non-domestic)` : label}
          </option>
        );
      })}
    </select>
  );
}
