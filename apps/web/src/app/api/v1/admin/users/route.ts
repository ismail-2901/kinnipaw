import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import {
  apiError,
  apiOk,
  CACHE_PRIVATE_NO_STORE,
  createRequestId,
  enforceRateLimit,
  logServerError,
  parseLimitParam,
} from '@/lib/api/http';
import { requireStaffApi } from '@/lib/auth/guards';
import { RATE_LIMIT_PRESETS } from '@/lib/security/rate-limit';

const accountStatusFilterSchema = z.enum(['active', 'suspended', 'deactivated']);

interface UserRoleAssignmentRow {
  role: { name: string } | { name: string }[] | null;
}

interface ProfileWithRolesRow {
  id: string;
  username: string;
  display_name: string;
  city: string | null;
  area_label: string | null;
  account_status: string;
  created_at: string;
  roles: UserRoleAssignmentRow[] | null;
}

export async function GET(request: NextRequest) {
  const requestId = createRequestId();

  try {
    const supabase = await createClient();
    const auth = await requireStaffApi(supabase, requestId, ['moderator', 'admin', 'super_admin']);
    if (!auth.ok) return auth.response;

    const rl = enforceRateLimit(
      request,
      'admin.users.get',
      RATE_LIMIT_PRESETS.read,
      requestId,
      auth.user.id
    );
    if (rl.response) return rl.response;

    const { searchParams } = new URL(request.url);
    const limit = parseLimitParam(searchParams.get('limit'), 30, 50);
    const rawStatus = searchParams.get('status')?.trim() || null;

    let validatedStatus: z.infer<typeof accountStatusFilterSchema> | null = null;
    if (rawStatus && rawStatus !== 'all') {
      const parsedStatus = accountStatusFilterSchema.safeParse(rawStatus);
      if (!parsedStatus.success) {
        return apiError(
          'VALIDATION_ERROR',
          'Invalid status filter.',
          requestId,
          400,
          undefined,
          rl.headers
        );
      }
      validatedStatus = parsedStatus.data;
    }

    let query = supabase
      .from('profiles')
      .select(`
        id,
        username,
        display_name,
        city,
        area_label,
        account_status,
        created_at,
        roles:user_role_assignments!user_role_assignments_user_id_fkey(role:roles(name))
      `)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (validatedStatus) {
      query = query.eq('account_status', validatedStatus);
    }

    const { data: profiles, error } = await query;

    if (error) {
      logServerError('admin.users.get', requestId, error);
      return apiError(
        'DATABASE_ERROR',
        'Failed to load users.',
        requestId,
        500,
        undefined,
        rl.headers
      );
    }

    const rows = (profiles as ProfileWithRolesRow[] | null) ?? [];
    const formatted = rows.map((profile) => ({
      id: profile.id,
      username: profile.username,
      display_name: profile.display_name,
      city: profile.city,
      area_label: profile.area_label,
      account_status: profile.account_status,
      created_at: profile.created_at,
      roles: (profile.roles ?? [])
        .map((assignment) => {
          const roleObj = Array.isArray(assignment.role) ? assignment.role[0] : assignment.role;
          return roleObj?.name ?? null;
        })
        .filter((name): name is string => Boolean(name)),
    }));

    return apiOk(formatted, requestId, {
      cacheControl: CACHE_PRIVATE_NO_STORE,
      headers: rl.headers,
    });
  } catch (err: unknown) {
    logServerError('admin.users.get', requestId, err);
    return apiError('INTERNAL_ERROR', 'An unexpected error occurred.', requestId, 500);
  }
}
