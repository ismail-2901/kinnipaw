import type { Database } from '@kinnipaw/database-types';

type ProfileRow = Database['public']['Tables']['profiles']['Row'];
type AnimalRow = Database['public']['Tables']['animals']['Row'];
type SpeciesRow = Database['public']['Tables']['species']['Row'];
type BreedRow = Database['public']['Tables']['breeds']['Row'];

export const PROFILE_COLUMNS = [
  'id',
  'display_name',
  'username',
  'bio',
  'city',
  'area_label',
] as const satisfies readonly (keyof ProfileRow)[];

export const ANIMAL_PROFILE_COLUMNS = [
  'id',
  'name',
  'sex',
  'date_of_birth',
  'breed_id',
] as const satisfies readonly (keyof AnimalRow)[];

const SPECIES_COLUMNS = ['common_name'] as const satisfies readonly (keyof SpeciesRow)[];
const BREED_COLUMNS = ['name'] as const satisfies readonly (keyof BreedRow)[];

export const PROFILE_SELECT = 'id, display_name, username, bio, city, area_label' as const;
export const ANIMAL_PROFILE_SELECT = 'id, name, sex, date_of_birth, breed_id, species:species(common_name), breed:breeds(name)' as const;
