import { describe, expect, it } from 'vitest';
import {
  ACTIVE_RESCUE_STATUSES,
  RESCUE_CASE_COLUMNS,
  RESCUE_SPECIES_COLUMNS,
  RESCUE_URGENCY_FILTERS,
} from '../rescue-cases';

describe('rescue case query contract', () => {
  it('selects fields present in the rescue case schema', () => {
    expect(RESCUE_CASE_COLUMNS).toEqual([
      'id',
      'urgency',
      'description',
      'case_status',
      'location_area_label',
      'created_at',
    ]);
    expect(RESCUE_SPECIES_COLUMNS).toEqual(['common_name']);
  });

  it('shows active rescue statuses and the schema urgency values', () => {
    expect(ACTIVE_RESCUE_STATUSES).toEqual(['open', 'assigned', 'in_progress']);
    expect(RESCUE_URGENCY_FILTERS).toEqual(['all', 'critical', 'high', 'medium', 'low']);
  });
});
