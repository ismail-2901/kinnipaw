import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createErrorResponse, createSuccessResponse } from '@kinnipaw/contracts';
import {
  checkRateLimit,
  getClientIdentifier,
  rateLimitHeaders,
  type RateLimitConfig,
} from '@/lib/security/rate-limit';

export const CACHE_PUBLIC_STATIC = 'public, s-maxage=3600, stale-while-revalidate=86400';
export const CACHE_PUBLIC_SHORT = 'public, s-maxage=30, stale-while-revalidate=120';
export const CACHE_PRIVATE_NO_STORE = 'private, no-store, max-age=0';

const uuidSchema = z.string().uuid();

export function createRequestId(): string {
  return crypto.randomUUID();
}

export function apiOk<T>(
  data: T,
  requestId: string,
  options?: {
    status?: number;
    nextCursor?: string | null;
    cacheControl?: string;
    headers?: Record<string, string>;
  }
) {
  const res = NextResponse.json(
    createSuccessResponse(data, requestId, options?.nextCursor ?? null),
    { status: options?.status ?? 200 }
  );
  if (options?.cacheControl) {
    res.headers.set('Cache-Control', options.cacheControl);
  }
  if (options?.headers) {
    for (const [k, v] of Object.entries(options.headers)) {
      res.headers.set(k, v);
    }
  }
  return res;
}

export function apiCreated<T>(
  data: T,
  requestId: string,
  headers?: Record<string, string>
) {
  return apiOk(data, requestId, {
    status: 201,
    cacheControl: CACHE_PRIVATE_NO_STORE,
    headers,
  });
}

export function apiError(
  code: string,
  message: string,
  requestId: string,
  status: number,
  details?: unknown,
  headers?: Record<string, string>
) {
  const res = NextResponse.json(createErrorResponse(code, message, requestId, details), {
    status,
  });
  res.headers.set('Cache-Control', CACHE_PRIVATE_NO_STORE);
  if (headers) {
    for (const [k, v] of Object.entries(headers)) {
      res.headers.set(k, v);
    }
  }
  return res;
}

export function enforceRateLimit(
  request: NextRequest,
  scope: string,
  config: RateLimitConfig,
  requestId: string,
  userId?: string | null
): { response: NextResponse | null; headers: Record<string, string> } {
  const identifier = getClientIdentifier(request, userId);
  const result = checkRateLimit(scope, identifier, config);
  const headers = rateLimitHeaders(result);
  if (!result.allowed) {
    return {
      response: apiError(
        'RATE_LIMITED',
        'Too many requests. Please slow down and try again shortly.',
        requestId,
        429,
        { retryAfterSec: result.retryAfterSec },
        headers
      ),
      headers,
    };
  }
  return { response: null, headers };
}

export async function parseJsonBody<TSchema extends z.ZodTypeAny>(
  request: NextRequest,
  schema: TSchema,
  requestId: string
): Promise<
  | { ok: true; data: z.infer<TSchema> }
  | { ok: false; response: NextResponse }
> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return {
      ok: false,
      response: apiError('BAD_REQUEST', 'Request body must be valid JSON.', requestId, 400),
    };
  }

  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ok: false,
      response: apiError('BAD_REQUEST', 'Request body must be a JSON object.', requestId, 400),
    };
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      response: apiError(
        'VALIDATION_ERROR',
        'Invalid request payload.',
        requestId,
        422,
        parsed.error.flatten()
      ),
    };
  }

  return { ok: true, data: parsed.data };
}

export function parseUuidParam(
  value: string | null | undefined,
  label: string,
  requestId: string
): { ok: true; value: string } | { ok: false; response: NextResponse } {
  const parsed = uuidSchema.safeParse(value);
  if (!parsed.success) {
    return {
      ok: false,
      response: apiError('VALIDATION_ERROR', `Invalid ${label} format.`, requestId, 400),
    };
  }
  return { ok: true, value: parsed.data };
}

export function parseLimitParam(
  raw: string | null,
  defaultLimit = 20,
  maxLimit = 50
): number {
  if (!raw) return defaultLimit;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 1) return defaultLimit;
  return Math.min(parsed, maxLimit);
}

/**
 * Escapes LIKE/ILIKE wildcard characters (%, _, \) so user search input
 * cannot perform wildcard-injection table scans.
 */
export function escapeIlike(input: string, maxLength = 80): string {
  return input
    .trim()
    .slice(0, maxLength)
    .replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export function logServerError(scope: string, requestId: string, err: unknown) {
  const safeSummary = err instanceof Error ? err.message : 'Unknown error';
  console.error(`[API:${scope}] requestId=${requestId} error=${safeSummary}`);
}
