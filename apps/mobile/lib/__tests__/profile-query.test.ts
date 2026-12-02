import { describe, expect, it } from 'vitest';
import { ANIMAL_PROFILE_COLUMNS, PROFILE_COLUMNS } from '../profile-query';

describe('mobile profile query contract', () => {
  it('selects profile fields from the shared profile schema', () => {
    expect(PROFILE_COLUMNS).toEqual([
      'id',
      'display_name',
      'username',
      'bio',
      'city',
      'area_label',
    ]);
  });

  it('selects animal fields from the shared animal schema', () => {
    expect(ANIMAL_PROFILE_COLUMNS).toEqual([
      'id',
      'name',
      'sex',
      'date_of_birth',
      'breed_id',
    ]);
  });
});
