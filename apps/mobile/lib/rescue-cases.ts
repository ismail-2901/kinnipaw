import type { Database } from '@kinnipaw/database-types';

type RescueCaseRow = Database['public']['Tables']['rescue_cases']['Row'];
type SpeciesRow = Database['public']['Tables']['species']['Row'];

export const RESCUE_CASE_COLUMNS = [
  'id',
  'urgency',
  'description',
  'case_status',
  'location_area_label',
  'created_at',
] as const satisfies readonly (keyof RescueCaseRow)[];

export const RESCUE_SPECIES_COLUMNS = ['common_name'] as const satisfies readonly (keyof SpeciesRow)[];

export const RESCUE_CASE_SELECT = `${RESCUE_CASE_COLUMNS.join(',')},species:species(${RESCUE_SPECIES_COLUMNS.join(',')})`;

export const ACTIVE_RESCUE_STATUSES = [
  'open',
  'assigned',
  'in_progress',
] as const satisfies readonly RescueCaseRow['case_status'][];

export const RESCUE_URGENCY_FILTERS = ['all', 'critical', 'high', 'medium', 'low'] as const;

export type RescueUrgencyFilter = (typeof RESCUE_URGENCY_FILTERS)[number];
