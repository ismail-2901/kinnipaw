import { hasAdminPermission, type UserRole } from '@kinnipaw/domain';
import { createClient } from '@/lib/supabase/server';
import { apiError } from '@/lib/api/http';

export interface StaffContext {
  userId: string;
  email: string | null;
  roles: UserRole[];
  isStaff: boolean;
}

const VALID_ROLES = new Set<UserRole>(['user', 'moderator', 'admin', 'super_admin']);

export async function getUserRoles(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string
): Promise<UserRole[]> {
  const { data } = await supabase
    .from('user_role_assignments')
    .select('role:roles(name)')
    .eq('user_id', userId);

  const roles: UserRole[] = [];
  for (const row of data ?? []) {
    const roleObj = Array.isArray(row.role) ? row.role[0] : row.role;
    const name = (roleObj as { name?: string } | null)?.name as UserRole | undefined;
    if (name && VALID_ROLES.has(name)) {
      roles.push(name);
    }
  }
  return roles.length > 0 ? roles : ['user'];
}

export async function getStaffContext(
  existingClient?: Awaited<ReturnType<typeof createClient>>
): Promise<StaffContext | null> {
  const supabase = existingClient ?? (await createClient());
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const roles = await getUserRoles(supabase, user.id);
  const isStaff = roles.some((role) => hasAdminPermission(role, 'moderator'));

  return {
    userId: user.id,
    email: user.email ?? null,
    roles,
    isStaff,
  };
}

export async function requireStaffApi(
  supabase: Awaited<ReturnType<typeof createClient>>,
  requestId: string,
  allowedRoles: UserRole[] = ['moderator', 'admin', 'super_admin']
) {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false as const,
      response: apiError('UNAUTHENTICATED', 'Authentication required.', requestId, 401),
    };
  }

  const roles = await getUserRoles(supabase, user.id);
  const permitted = roles.some((role) => allowedRoles.includes(role));

  if (!permitted) {
    return {
      ok: false as const,
      response: apiError(
        'FORBIDDEN',
        'Platform staff authorization is required for this action.',
        requestId,
        403
      ),
    };
  }

  return {
    ok: true as const,
    user,
    roles,
  };
}
