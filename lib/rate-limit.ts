import { createHash } from "node:crypto";

/**
 * Best-effort client IP. On Vercel the edge proxy overwrites
 * x-forwarded-for, so the first entry is the visitor address. Locally it may
 * be missing, in which case every request shares the "local" bucket.
 */
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return (
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("cf-connecting-ip")?.trim() ||
    "local"
  );
}

export function hashIp(ip: string): string {
  const salt = process.env.RATE_LIMIT_SALT ?? "leantokens-ip-salt-v1";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 24);
}

export function rateLimitKey(route: string, request: Request): string {
  return `${route}:${hashIp(getClientIp(request))}`;
}

const memoryBuckets = new Map<string, { windowStart: number; count: number }>();

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

/** In-memory fixed-window limiter for local dev and tests. */
export function memoryRateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
  nowMs: number = Date.now(),
): RateLimitDecision {
  const existing = memoryBuckets.get(key);
  const windowMs = windowSeconds * 1000;
  if (!existing || nowMs - existing.windowStart >= windowMs) {
    memoryBuckets.set(key, { windowStart: nowMs, count: 1 });
    return { allowed: 1 <= limit, remaining: limit - 1, retryAfterSec: 0 };
  }
  existing.count += 1;
  const allowed = existing.count <= limit;
  const retryAfterSec = Math.ceil(
    (existing.windowStart + windowMs - nowMs) / 1000,
  );
  return {
    allowed,
    remaining: Math.max(0, limit - existing.count),
    retryAfterSec: allowed ? 0 : Math.max(1, retryAfterSec),
  };
}

export function resetMemoryRateLimits(): void {
  memoryBuckets.clear();
}
