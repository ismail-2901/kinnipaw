import type { Database } from '@kinnipaw/database-types';

type ProviderProfileRow = Database['public']['Tables']['provider_profiles']['Row'];
export type ProviderType = ProviderProfileRow['provider_type'];

export const PROVIDER_COLUMNS = [
  'id',
  'public_name',
  'provider_type',
  'description',
  'verification_status',
  'public_address',
] as const satisfies readonly (keyof ProviderProfileRow)[];

export const PROVIDER_TYPES = [
  'all',
  'veterinarian',
  'clinic',
  'trainer',
  'groomer',
  'boarding',
  'other',
] as const satisfies readonly ('all' | ProviderType)[];

export type ProviderTypeFilter = (typeof PROVIDER_TYPES)[number];
