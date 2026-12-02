import { describe, expect, it } from 'vitest';
import { PROVIDER_COLUMNS, PROVIDER_TYPES } from '../providers-query';

describe('mobile provider query contract', () => {
  it('selects fields that exist on provider profiles', () => {
    expect(PROVIDER_COLUMNS).toEqual([
      'id',
      'public_name',
      'provider_type',
      'description',
      'verification_status',
      'public_address',
    ]);
  });

  it('offers only provider types allowed by the database schema', () => {
    expect(PROVIDER_TYPES).toEqual([
      'all',
      'veterinarian',
      'clinic',
      'trainer',
      'groomer',
      'boarding',
      'other',
    ]);
  });
});
