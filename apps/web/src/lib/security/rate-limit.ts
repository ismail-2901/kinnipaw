import type { NextRequest } from 'next/server';

export interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSec: number;
}

export const RATE_LIMIT_PRESETS = {
  auth: { windowMs: 60_000, maxRequests: 15 },
  ai: { windowMs: 60_000, maxRequests: 25 },
  mutation: { windowMs: 60_000, maxRequests: 45 },
  report: { windowMs: 60_000, maxRequests: 12 },
  search: { windowMs: 60_000, maxRequests: 90 },
  read: { windowMs: 60_000, maxRequests: 160 },
} as const satisfies Record<string, RateLimitConfig>;

interface BucketEntry {
  timestamps: number[];
}

const store = new Map<string, BucketEntry>();
const MAX_BUCKETS = 10_000;

function pruneStore(now: number, maxWindowMs: number) {
  if (store.size < MAX_BUCKETS) return;
  for (const [key, entry] of store.entries()) {
    const fresh = entry.timestamps.filter((ts) => now - ts < maxWindowMs);
    if (fresh.length === 0) {
      store.delete(key);
    } else {
      entry.timestamps = fresh;
    }
  }
}

export function getClientIdentifier(request: NextRequest, userId?: string | null): string {
  if (userId) return `u:${userId}`;
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const realIp = request.headers.get('x-real-ip')?.trim();
  return `ip:${forwarded || realIp || 'local'}`;
}

export function checkRateLimit(
  scope: string,
  identifier: string,
  config: RateLimitConfig
): RateLimitResult {
  const now = Date.now();
  pruneStore(now, config.windowMs);

  const key = `${scope}:${identifier}`;
  const entry = store.get(key) ?? { timestamps: [] };
  const windowStart = now - config.windowMs;
  const fresh = entry.timestamps.filter((ts) => ts > windowStart);

  if (fresh.length >= config.maxRequests) {
    const oldest = fresh[0] ?? now;
    const resetAt = oldest + config.windowMs;
    const retryAfterSec = Math.max(1, Math.ceil((resetAt - now) / 1000));
    entry.timestamps = fresh;
    store.set(key, entry);
    return {
      allowed: false,
      limit: config.maxRequests,
      remaining: 0,
      resetAt,
      retryAfterSec,
    };
  }

  fresh.push(now);
  entry.timestamps = fresh;
  store.set(key, entry);

  return {
    allowed: true,
    limit: config.maxRequests,
    remaining: Math.max(0, config.maxRequests - fresh.length),
    resetAt: now + config.windowMs,
    retryAfterSec: 0,
  };
}

export function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
  const headers: Record<string, string> = {
    'X-RateLimit-Limit': String(result.limit),
    'X-RateLimit-Remaining': String(result.remaining),
    'X-RateLimit-Reset': String(Math.ceil(result.resetAt / 1000)),
  };
  if (!result.allowed) {
    headers['Retry-After'] = String(result.retryAfterSec);
  }
  return headers;
}
